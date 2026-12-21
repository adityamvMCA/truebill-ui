import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  FileText,
  Loader2,
  PackageCheck,
  ReceiptText,
  ShieldCheck,
} from "lucide-react";
import toast from "react-hot-toast";

import Button from "../../../components/common/Form/Button";
import Input from "../../../components/common/Form/Input";
import Textarea from "../../../components/common/Form/Textarea";
import BoxModal from "../../../components/common/Modal/BoxModal";
import EntitySearchPicker from "../../../components/common/EntitySearchPicker/EntitySearchPicker";
import api from "../../../services/api";

import { PrintDocument } from "../../../invoice-templates/TemplateManager";
import ShareInvoiceButton from "../../../components/common/ShareInvoice/ShareInvoiceButton";

import "../../PurchaseReturns/PurchaseReturns.css";

const getLocalDate = () => {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
};

const toDateInput = (value) => {
  if (!value) return getLocalDate();
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const dt = new Date(value);
  return Number.isNaN(dt.getTime()) ? getLocalDate() : dt.toISOString().slice(0, 10);
};

const toMilli = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 1000);
};

const formatQuantity = (value) => {
  const n = Number(value || 0);
  if (!Number.isFinite(n)) return "0";
  return Number(n.toFixed(3)).toString();
};

const formatMoney = (paise) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format((Number(paise) || 0) / 100);

const getErrorMessage = (error) => {
  const data = error?.response?.data;

  if (typeof data?.message === "string") return data.message;
  if (typeof data?.error === "string") return data.error;

  if (Array.isArray(data?.errors) && data.errors.length) {
    return data.errors
      .map((item) =>
        typeof item === "string"
          ? item
          : item?.message || item?.msg || String(item),
      )
      .join(", ");
  }

  return error?.message || "Unable to save sales return. Please try again.";
};

const getReturnNumber = (item) =>
  item?.returnNumber || item?.salesReturnNumber || item?.documentNumber || "";

const getSavedReturn = (response) =>
  response?.data?.salesReturn ||
  response?.data?.data ||
  response?.data?.return ||
  response?.data;

const extractInvoice = (response) =>
  response?.data?.invoice ||
  response?.data?.data ||
  (response?.data?._id ? response.data : null) ||
  (response?._id ? response : null);

const extractReturnsList = (response) =>
  Array.isArray(response?.data?.data)
    ? response.data.data
    : Array.isArray(response?.data?.salesReturns)
      ? response.data.salesReturns
      : Array.isArray(response?.data)
        ? response.data
        : [];

const parsePickerResponse = (response, key) => {
  const body = response?.data || response;
  const data = Array.isArray(body?.data)
    ? body.data
    : Array.isArray(body?.[key])
      ? body[key]
      : Array.isArray(body)
        ? body
        : [];
  const pagination = body?.pagination || body?.data?.pagination;
  const total = Number(
    pagination?.total ??
      pagination?.totalRecords ??
      pagination?.totalItems ??
      data.length,
  );
  return {
    data,
    total: Number.isFinite(total) ? Math.max(0, total) : data.length,
  };
};

const computeLinePreviewPaise = (line, qtyInput) => {
  const qty = Number(qtyInput);
  const srcQty = Number(line?.quantity || 0);
  if (!Number.isFinite(qty) || qty <= 0 || srcQty <= 0) return null;

  const scale = (paise) => Math.round(((Number(paise || 0) * qty) / srcQty));
  const taxablePaise = scale(line.taxableAmountPaise);
  const cgstPaise = scale(line.cgstAmountPaise);
  const sgstPaise = scale(line.sgstAmountPaise);
  const igstPaise = scale(line.igstAmountPaise);
  const taxPaise = cgstPaise + sgstPaise + igstPaise;
  const totalPaise = taxablePaise + taxPaise;

  return { taxablePaise, taxPaise, totalPaise };
};

const initialFormState = () => ({
  invoiceNumber: "",
  returnDate: getLocalDate(),
  updateStock: true,
  notes: "",
});

function SalesReturnModal({
  isOpen,
  onClose,
  onSave,
  editData = null,
  mode = "create",
}) {
  const [formData, setFormData] = useState(initialFormState);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [lines, setLines] = useState([]);
  const [loadingInvoice, setLoadingInvoice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [posting, setPosting] = useState(false);
  const [inlineError, setInlineError] = useState("");

  const abortRef = useRef(null);

  const isView = mode === "view";
  const isEdit = mode === "edit";
  const busy = saving || posting || loadingInvoice;
  const canPost =
    Boolean(editData) &&
    editData.status === "CREATED" &&
    Boolean(getReturnNumber(editData));

  const fetchInvoiceOptions = useCallback(
    async ({ search, page, limit, signal }) => {
      try {
        const response = await api.sales.getAll(
          {
            search,
            page,
            limit,
            status: "POSTED",
          },
          { signal },
        );
        return parsePickerResponse(response, "invoices");
      } catch (err) {
        console.error("Failed to fetch sales invoices:", err);
        return { data: [], total: 0 };
      }
    },
    [],
  );

  const loadInvoiceAndBuildLines = useCallback(
    async (invNumber, existingReturn = null) => {
      if (!invNumber) {
        setSelectedInvoice(null);
        setLines([]);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        setLoadingInvoice(true);
        setInlineError("");

        const [invRes, retRes] = await Promise.all([
          api.sales.getByNumber(invNumber),
          api.salesReturn
            .getAll({
              invoiceNumber: invNumber,
              page: 1,
              limit: 100,
            })
            .catch(() => null),
        ]);

        if (controller.signal.aborted) return;

        const fullInv = extractInvoice(invRes);
        if (!fullInv || !Array.isArray(fullInv.items)) {
          throw new Error("Could not load line items for this invoice.");
        }

        setSelectedInvoice(fullInv);

        // Sum prior non-cancelled returned quantities by invoiceItemIndex
        const currentReturnNo = existingReturn ? getReturnNumber(existingReturn) : "";
        const alreadyReturnedMilli = new Map();
        for (const r of extractReturnsList(retRes)) {
          if (r.status === "CANCELLED") continue;
          if (currentReturnNo && getReturnNumber(r) === currentReturnNo) continue;
          for (const it of r.items || []) {
            const idxKey = Number(it.invoiceItemIndex);
            alreadyReturnedMilli.set(
              idxKey,
              (alreadyReturnedMilli.get(idxKey) || 0) + toMilli(it.quantity),
            );
          }
        }

        // Pre-map existing return items when editing
        const existingMap = new Map();
        if (existingReturn && Array.isArray(existingReturn.items)) {
          for (const it of existingReturn.items) {
            existingMap.set(Number(it.invoiceItemIndex), String(it.quantity ?? ""));
          }
        }

        const prepared = fullInv.items.map((invItem, index) => {
          const invoicedMilli = toMilli(invItem.quantity);
          const returnedMilli = alreadyReturnedMilli.get(index) || 0;
          const remainingMilli = Math.max(0, invoicedMilli - returnedMilli);
          const existingQty = existingMap.get(index);
          const selected = existingQty !== undefined;

          return {
            ...invItem,
            invoiceItemIndex: index,
            invoicedMilli,
            returnedMilli,
            remainingMilli,
            selected,
            returnQuantity: selected
              ? existingQty
              : "",
          };
        });

        setLines(prepared);

        if (!existingReturn) {
          const invDateStr = toDateInput(fullInv.invoiceDate);
          setFormData((prev) => ({
            ...prev,
            invoiceNumber: fullInv.invoiceNumber || invNumber,
            returnDate: prev.returnDate < invDateStr ? invDateStr : prev.returnDate,
          }));
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          const msg = getErrorMessage(err);
          setInlineError(msg);
          toast.error(msg);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingInvoice(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (!isOpen) return;

    setInlineError("");
    setSelectedInvoice(null);
    setLines([]);

    if (editData) {
      const invNumber =
        editData.invoiceNumber || editData.sourceInvoiceNumber || "";

      setFormData({
        invoiceNumber: invNumber,
        returnDate: toDateInput(editData.returnDate),
        updateStock: editData.updateStock !== false,
        notes: editData.notes || "",
      });

      if (invNumber && !isView) {
        void loadInvoiceAndBuildLines(invNumber, editData);
      }
    } else {
      setFormData(initialFormState());
    }

    return () => {
      abortRef.current?.abort();
    };
  }, [editData, isOpen, isView, loadInvoiceAndBuildLines]);

  const handleSelectInvoice = (id, invoiceOption) => {
    if (saving || posting || isEdit || isView) return;

    if (!id || !invoiceOption) {
      setFormData((prev) => ({ ...prev, invoiceNumber: "" }));
      setSelectedInvoice(null);
      setLines([]);
      setInlineError("");
      return;
    }

    const invNumber = invoiceOption.invoiceNumber || id;
    setFormData((prev) => ({ ...prev, invoiceNumber: invNumber }));
    void loadInvoiceAndBuildLines(invNumber, null);
  };

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const updateLine = (invoiceItemIndex, updates) => {
    if (busy || isView) return;
    setLines((prev) =>
      prev.map((line) =>
        line.invoiceItemIndex === invoiceItemIndex
          ? { ...line, ...updates }
          : line,
      ),
    );
  };

  const handleToggleLine = (line, checked) => {
    const defaultQty =
      line.returnQuantity !== ""
        ? line.returnQuantity
        : String(line.remainingMilli / 1000);
    updateLine(line.invoiceItemIndex, {
      selected: checked,
      returnQuantity: checked ? defaultQty : line.returnQuantity,
    });
  };

  const handleUseAvailable = (line) => {
    updateLine(line.invoiceItemIndex, {
      selected: true,
      returnQuantity: String(line.remainingMilli / 1000),
    });
  };

  const availableLines = useMemo(
    () => lines.filter((l) => l.remainingMilli > 0),
    [lines],
  );

  const allAvailableSelected =
    availableLines.length > 0 && availableLines.every((l) => l.selected);

  const toggleSelectAll = () => {
    if (busy || isView || availableLines.length === 0) return;
    const nextSelected = !allAvailableSelected;
    setLines((prev) =>
      prev.map((line) => {
        if (line.remainingMilli <= 0) return line;
        return {
          ...line,
          selected: nextSelected,
          returnQuantity:
            nextSelected && line.returnQuantity === ""
              ? String(line.remainingMilli / 1000)
              : line.returnQuantity,
        };
      }),
    );
  };

  const preview = useMemo(() => {
    const selected = lines.filter((l) => l.selected);
    let taxablePaise = 0;
    let taxPaise = 0;
    let totalPaise = 0;
    const errors = [];

    for (const line of selected) {
      const qty = Number(line.returnQuantity);
      if (line.returnQuantity === "" || !Number.isFinite(qty) || qty <= 0) {
        errors.push(`Enter a valid return quantity for ${line.productName}`);
        continue;
      }
      const maxQty = line.remainingMilli / 1000;
      if (qty > maxQty + 0.000001) {
        errors.push(
          `Return quantity for ${line.productName} cannot exceed available (${formatQuantity(maxQty)})`,
        );
        continue;
      }
      const p = computeLinePreviewPaise(line, qty);
      if (p) {
        taxablePaise += p.taxablePaise;
        taxPaise += p.taxPaise;
        totalPaise += p.totalPaise;
      }
    }

    return {
      selectedCount: selected.length,
      taxablePaise,
      taxPaise,
      totalPaise,
      errors,
    };
  }, [lines]);

  const validateForm = () => {
    if (!formData.invoiceNumber.trim()) {
      toast.error("Select a posted Sales Invoice");
      return false;
    }

    if (!formData.returnDate) {
      toast.error("Return date is required");
      return false;
    }

    if (selectedInvoice?.invoiceDate) {
      const invDate = toDateInput(selectedInvoice.invoiceDate);
      if (formData.returnDate < invDate) {
        toast.error(`Return date cannot be before invoice date (${invDate})`);
        return false;
      }
    }

    const chosen = lines.filter((l) => l.selected);
    if (chosen.length === 0) {
      toast.error("Select at least one invoice item checkbox to return");
      return false;
    }

    if (preview.errors.length > 0) {
      toast.error(preview.errors[0]);
      return false;
    }

    return true;
  };

  const handleSave = async () => {
    if (busy || isView || !validateForm()) return;

    const returnNumber = getReturnNumber(editData);
    if (isEdit && !returnNumber) {
      toast.error("Return number is missing; unable to update");
      return;
    }

    const returnItems = lines
      .filter((l) => l.selected)
      .map((l) => ({
        invoiceItemIndex: l.invoiceItemIndex,
        quantity: Number(l.returnQuantity),
      }));

    const basePayload = {
      returnDate: formData.returnDate,
      updateStock: Boolean(formData.updateStock),
      items: returnItems,
      notes: formData.notes.trim() || null,
    };

    const payload = isEdit
      ? basePayload
      : {
          invoiceNumber: formData.invoiceNumber.trim(),
          ...basePayload,
        };

    try {
      setSaving(true);
      setInlineError("");

      const response = isEdit
        ? await api.salesReturn.update(returnNumber, payload)
        : await api.salesReturn.create(payload);

      const savedReturn = getSavedReturn(response);
      if (!savedReturn || typeof savedReturn !== "object") {
        throw new Error("Sales return was not returned by the server");
      }

      toast.success(
        isEdit
          ? "Sales return updated successfully"
          : "Sales return created successfully",
      );

      onSave?.(savedReturn, isEdit);
      onClose?.();
    } catch (error) {
      console.error("Unable to save sales return:", error);
      const msg = getErrorMessage(error);
      setInlineError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handlePost = async () => {
    if (busy || !canPost) return;

    const returnNumber = getReturnNumber(editData);
    const confirmed = window.confirm(
      `Post sales return ${returnNumber}? This creates the accounting journal and cannot be edited or deleted afterwards.`,
    );
    if (!confirmed) return;

    try {
      setPosting(true);
      const response = await api.salesReturn.post(returnNumber);
      const postedReturn = getSavedReturn(response);
      if (!postedReturn || typeof postedReturn !== "object") {
        throw new Error("Posted sales return was not returned by the server");
      }

      toast.success("Sales return posted successfully");
      onSave?.(postedReturn, true);
      onClose?.();
    } catch (error) {
      console.error("Unable to post sales return:", error);
      toast.error(getErrorMessage(error));
    } finally {
      setPosting(false);
    }
  };

  const footer = (
    <div className="pr-modal-footer">
      <span className="pr-footer-note">
        <ShieldCheck size={15} />
        {isView
          ? "View return details and credit note"
          : "Check the items and enter quantities to return"}
      </span>

      <div className="pr-footer-actions">
        {isView && editData && (
          <>
            <PrintDocument
              invoice={editData}
              kind="salesReturn"
              label="Print Credit Note"
            />
            <ShareInvoiceButton
              row={editData}
              label="Share Credit Note"
            />
          </>
        )}

        <Button
          type="button"
          variant="secondary"
          onClick={onClose}
          disabled={saving || posting}
        >
          {isView ? "Close" : "Cancel"}
        </Button>

        {canPost && (
          <Button
            type="button"
            variant={isView ? "primary" : "secondary"}
            onClick={handlePost}
            loading={posting}
            disabled={busy}
          >
            {posting ? "Posting..." : "Post Return"}
          </Button>
        )}

        {!isView && (
          <Button
            type="button"
            variant="primary"
            onClick={handleSave}
            loading={saving}
            disabled={busy || preview.selectedCount === 0}
          >
            {saving ? "Saving..." : isEdit ? "Update Return" : "Create Return"}
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <BoxModal
      show={isOpen}
      onClose={onClose}
      title={
        isView
          ? "Sales Return Details"
          : isEdit
            ? "Edit Sales Return"
            : "Create Sales Return"
      }
      subtitle={
        isView
          ? "Review returned items, tax adjustments, and credit note"
          : isEdit
            ? "Update selected return items, quantities, or date"
            : "Select a posted sales invoice and check the items to return"
      }
      width="min(1080px, calc(100vw - 24px))"
      footer={footer}
    >
      <div className="pr-modal-content">
        {inlineError && (
          <div className="pr-notice pr-notice--error" role="alert" style={{ marginBottom: 14 }}>
            <div>
              <strong>Unable to complete request</strong>
              <p>{inlineError}</p>
            </div>
          </div>
        )}

        {/* Section 1: Invoice & Return Metadata */}
        <section className="pr-panel">
          <div className="box-modal-section-header">
            <div className="box-modal-section-icon">
              <ReceiptText size={17} />
            </div>
            <div className="box-modal-section-header-content">
              <h3>Return Information</h3>
              <p>Select posted sales invoice and return date</p>
            </div>
          </div>

          <div className="box-modal-form-grid">
            {editData && (
              <Input
                label="Return Number"
                name="returnNumber"
                value={getReturnNumber(editData)}
                disabled
              />
            )}

            {isView || isEdit ? (
              <Input
                label="Sales Invoice Number"
                name="invoiceNumber"
                value={formData.invoiceNumber}
                disabled
              />
            ) : (
              <EntitySearchPicker
                label="Sales Invoice"
                placeholder="Search posted Sales Invoice..."
                fetchOptions={fetchInvoiceOptions}
                getOptionId={(inv) => inv?.invoiceNumber || String(inv?._id || "")}
                getOptionLabel={(inv) =>
                  inv
                    ? `${inv.invoiceNumber} — ${inv.customerName || inv.customer?.name || inv.partyName || "Customer"}`
                    : ""
                }
                getOptionSubtitle={(inv) =>
                  inv
                    ? `Date: ${inv.invoiceDate ? new Date(inv.invoiceDate).toLocaleDateString("en-IN") : "N/A"} · Total: ${formatMoney(inv.totalAmountPaise ?? Number(inv.totalAmount || 0) * 100)}`
                    : ""
                }
                selectedIds={formData.invoiceNumber ? [formData.invoiceNumber] : []}
                selectedLabel={
                  formData.invoiceNumber
                    ? selectedInvoice?.invoiceNumber === formData.invoiceNumber
                      ? `${selectedInvoice.invoiceNumber} — ${selectedInvoice.customerName || "Customer"}`
                      : formData.invoiceNumber
                    : ""
                }
                onToggle={handleSelectInvoice}
                multiple={false}
                disabled={saving || posting}
                emptyMessage="No posted sales invoices found."
              />
            )}

            <Input
              label="Return Date"
              name="returnDate"
              type="date"
              min={
                selectedInvoice?.invoiceDate
                  ? toDateInput(selectedInvoice.invoiceDate)
                  : undefined
              }
              value={formData.returnDate}
              onChange={handleChange}
              required
              disabled={busy || isView}
            />

            {editData && (
              <Input
                label="Status"
                name="status"
                value={editData.status || "CREATED"}
                disabled
              />
            )}
          </div>

          {selectedInvoice && !isView && (
            <div className="pr-source-card" style={{ marginTop: 14 }}>
              <div>
                <CheckCircle2 size={19} />
                <div className="pr-source-copy">
                  <strong>{selectedInvoice.customerName || "Customer"}</strong>
                  <span>
                    {selectedInvoice.invoiceNumber} ·{" "}
                    {selectedInvoice.invoiceDate
                      ? new Date(selectedInvoice.invoiceDate).toLocaleDateString("en-IN")
                      : ""}{" "}
                    · {selectedInvoice.taxMode || "NONE"}
                  </span>
                </div>
              </div>

              <div className="pr-source-amount">
                <span>Invoice Total</span>
                <strong>{formatMoney(selectedInvoice.totalAmountPaise)}</strong>
              </div>
            </div>
          )}

          <div style={{ marginTop: 14 }}>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 9,
                fontSize: 14,
                cursor: isView || busy ? "default" : "pointer",
              }}
            >
              <input
                type="checkbox"
                name="updateStock"
                checked={formData.updateStock}
                onChange={handleChange}
                disabled={busy || isView}
              />
              Update stock (add returned quantity back to inventory)
            </label>
          </div>
        </section>

        {/* Section 2: View Mode Items vs Checkbox Selection */}
        {isView && editData ? (
          <section className="pr-panel">
            <div className="box-modal-section-header">
              <div className="box-modal-section-icon">
                <PackageCheck size={17} />
              </div>
              <div className="box-modal-section-header-content">
                <h3>Returned Items</h3>
                <p>
                  Customer: {editData.customerName || "—"} · Source Invoice:{" "}
                  {editData.sourceInvoiceNumber || editData.invoiceNumber || "—"}
                </p>
              </div>
            </div>

            <div className="pr-item-list">
              {(editData.items || []).map((item, idx) => (
                <div key={idx} className="pr-item-card">
                  <div className="pr-item-main">
                    <div className="pr-product-copy">
                      <strong>{item.productName || `Item #${item.invoiceItemIndex}`}</strong>
                      <span>
                        {[item.productCode, item.unit].filter(Boolean).join(" · ") ||
                          `Line #${item.invoiceItemIndex}`}
                      </span>
                    </div>
                  </div>
                  <div className="pr-quantity-summary">
                    <div>
                      <span>Return Qty</span>
                      <strong>{formatQuantity(item.quantity)}</strong>
                    </div>
                    <div>
                      <span>Rate</span>
                      <strong>{formatMoney(item.unitRatePaise)}</strong>
                    </div>
                    <div>
                      <span>GST</span>
                      <strong>{item.gstRate ?? 0}%</strong>
                    </div>
                  </div>
                  <div className="pr-line-total">
                    <span>Line Total</span>
                    <strong>{formatMoney(item.totalAmountPaise)}</strong>
                  </div>
                </div>
              ))}
            </div>

            <div className="pr-total-banner" style={{ marginTop: 14 }}>
              <div>
                <span>Total Sales Return (Credit Note)</span>
                <p>
                  Taxable: {formatMoney(editData.taxableAmountPaise)} · Tax:{" "}
                  {formatMoney(
                    (editData.cgstAmountPaise || 0) +
                      (editData.sgstAmountPaise || 0) +
                      (editData.igstAmountPaise || 0),
                  )}
                </p>
              </div>
              <strong>{formatMoney(editData.totalAmountPaise)}</strong>
            </div>
          </section>
        ) : (
          <section className="pr-panel">
            <div className="pr-items-heading">
              <div className="box-modal-section-header" style={{ marginBottom: 0 }}>
                <div className="box-modal-section-icon">
                  <PackageCheck size={17} />
                </div>
                <div className="box-modal-section-header-content">
                  <h3>Select Return Items</h3>
                  <p>
                    {selectedInvoice
                      ? "Check the items being returned and adjust quantities"
                      : "Select a posted Sales Invoice above to load its line items"}
                  </p>
                </div>
              </div>

              {selectedInvoice && availableLines.length > 0 && (
                <button
                  type="button"
                  className="pr-text-button"
                  onClick={toggleSelectAll}
                  disabled={busy}
                >
                  {allAvailableSelected ? "Clear selection" : "Select all available"}
                </button>
              )}
            </div>

            {loadingInvoice ? (
              <div className="pr-loading-state">
                <Loader2 className="pr-spin" size={26} />
                <span>Loading invoice items...</span>
              </div>
            ) : !selectedInvoice ? (
              <div
                style={{
                  padding: "20px 14px",
                  borderRadius: 10,
                  border: "1px dashed var(--border-color, #cbd5e1)",
                  textAlign: "center",
                  color: "var(--text-secondary, #64748b)",
                  fontSize: 13,
                  marginTop: 12,
                }}
              >
                Pick a posted Sales Invoice above — all line items with checkboxes will appear here automatically.
              </div>
            ) : lines.length === 0 ? (
              <div style={{ padding: 16, fontSize: 13, color: "var(--text-secondary)" }}>
                No items found on this invoice.
              </div>
            ) : (
              <>
                <div className="pr-item-list" style={{ marginTop: 14 }}>
                  {lines.map((line) => {
                    const unavailable = line.remainingMilli <= 0;
                    const linePreview =
                      line.selected && line.returnQuantity !== ""
                        ? computeLinePreviewPaise(line, line.returnQuantity)
                        : null;

                    return (
                      <div
                        key={line.invoiceItemIndex}
                        className={[
                          "pr-item-card",
                          line.selected ? "pr-item-card--selected" : "",
                          unavailable ? "pr-item-card--disabled" : "",
                        ].join(" ")}
                      >
                        <div className="pr-item-main">
                          <input
                            type="checkbox"
                            aria-label={`Return ${line.productName}`}
                            checked={line.selected}
                            disabled={busy || unavailable}
                            onChange={(e) => handleToggleLine(line, e.target.checked)}
                          />

                          <div className="pr-product-copy">
                            <strong>{line.productName || `Item #${line.invoiceItemIndex + 1}`}</strong>
                            <span>
                              {[
                                line.productCode,
                                line.unit,
                                `Rate: ${formatMoney(line.unitRatePaise)}`,
                                `GST ${line.gstRate ?? 0}%`,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                            <span className="pr-item-stock-note">
                              {formData.updateStock && line.trackInventory
                                ? "Inventory will increase on post"
                                : "Accounting credit only"}
                            </span>
                          </div>
                        </div>

                        <div className="pr-quantity-summary">
                          <div>
                            <span>Invoiced</span>
                            <strong>{formatQuantity(line.invoicedMilli / 1000)}</strong>
                          </div>
                          <div>
                            <span>Returned</span>
                            <strong>{formatQuantity(line.returnedMilli / 1000)}</strong>
                          </div>
                          <div className="pr-available">
                            <span>Available</span>
                            <strong>{formatQuantity(line.remainingMilli / 1000)}</strong>
                          </div>
                        </div>

                        <div className="pr-item-entry">
                          <Input
                            label="Return Qty"
                            type="number"
                            min="0.001"
                            max={line.remainingMilli / 1000}
                            step="any"
                            value={line.returnQuantity}
                            onChange={(e) =>
                              updateLine(line.invoiceItemIndex, {
                                selected: true,
                                returnQuantity: e.target.value,
                              })
                            }
                            placeholder="0"
                            disabled={busy || unavailable || !line.selected}
                          />

                          <button
                            type="button"
                            className="pr-text-button"
                            onClick={() => handleUseAvailable(line)}
                            disabled={busy || unavailable}
                          >
                            Use available
                          </button>
                        </div>

                        <div className="pr-line-total">
                          <span>Return value</span>
                          <strong>
                            {linePreview ? formatMoney(linePreview.totalPaise) : "—"}
                          </strong>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {preview.errors.length > 0 && (
                  <div className="pr-field-error" role="alert">
                    {preview.errors[0]}
                  </div>
                )}

                <div className="pr-totals-card" style={{ marginTop: 14 }}>
                  <h4>Return Summary</h4>
                  <div className="pr-summary-row">
                    <span>Selected items</span>
                    <strong>{preview.selectedCount}</strong>
                  </div>
                  <div className="pr-summary-row">
                    <span>Taxable adjustment</span>
                    <strong>{formatMoney(preview.taxablePaise)}</strong>
                  </div>
                  <div className="pr-summary-row">
                    <span>GST adjustment</span>
                    <strong>{formatMoney(preview.taxPaise)}</strong>
                  </div>
                  <div className="pr-summary-total">
                    <span>Estimated Credit Note Total</span>
                    <strong>{formatMoney(preview.totalPaise)}</strong>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {/* Section 3: Notes */}
        <section className="pr-panel">
          <div className="box-modal-section-header">
            <div className="box-modal-section-icon">
              <FileText size={17} />
            </div>
            <div className="box-modal-section-header-content">
              <h3>Additional Information</h3>
              <p>Return notes and special instructions</p>
            </div>
          </div>

          <div className="box-modal-form-grid">
            <div className="box-modal-form-full">
              <Textarea
                label="Notes"
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                placeholder="Enter return notes..."
                rows={3}
                maxLength={500}
                disabled={busy || isView}
              />
            </div>
          </div>
        </section>
      </div>
    </BoxModal>
  );
}

export default SalesReturnModal;
