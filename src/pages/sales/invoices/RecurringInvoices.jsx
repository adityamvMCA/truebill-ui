import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarClock,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Zap,
} from "lucide-react";
import toast from "react-hot-toast";
import Button from "../../../components/common/Form/Button";
import EntitySearchPicker from "../../../components/common/EntitySearchPicker/EntitySearchPicker";
import StatusField from "../../../components/common/StatusField/StatusField";
import api from "../../../services/api";
import salesInvoiceApi from "../../../services/modules/salesInvoiceApi";
import QuickCustomerModal from "../../../components/common/QuickCreate/QuickCustomerModal";
import ProductModal from "../../Products/ProductModal";
import { SALES_PATHS, localDate } from "./salesInvoiceUtils";

const customerApi = api.customers || api.customer;
const productApi = api.products || api.product;

const normalizeId = (value) =>
  typeof value === "object" && value !== null
    ? String(value._id || value.id || "")
    : String(value || "");

const parsePickerPage = (response, key) => {
  const body = response?.data;
  if (body?.success === false) {
    throw new Error(body.message || `Unable to load ${key}.`);
  }
  const data = Array.isArray(body?.data)
    ? body.data
    : Array.isArray(body?.data?.[key])
      ? body.data[key]
      : Array.isArray(body?.[key])
        ? body[key]
        : [];
  const pagination = body?.pagination || body?.data?.pagination;
  const rawTotal =
    pagination?.total ??
    pagination?.totalRecords ??
    pagination?.totalItems ??
    data.length;
  return {
    data,
    total: Number.isFinite(Number(rawTotal)) ? Number(rawTotal) : data.length,
  };
};

const fetchCustomerOptions = async ({ search, page, limit }) => {
  const response = await customerApi.getAll({
    search,
    page,
    limit,
    status: "Active",
  });
  return parsePickerPage(response, "customers");
};

const fetchProductOptions = async ({ search, page, limit }) => {
  const response = await productApi.getAll({
    search,
    page,
    limit,
    status: "ACTIVE",
  });
  return parsePickerPage(response, "products");
};

const getCustomerId = (record) => normalizeId(record);
const getCustomerLabel = (record) =>
  record?.customerName || record?.customerCode || "Customer";
const getCustomerSubtitle = (record) =>
  [record?.customerCode, record?.city, record?.phone].filter(Boolean).join(" · ");

const getProductId = (record) => normalizeId(record);
const getProductLabel = (record) =>
  record?.name || record?.productCode || "Product";
const getProductSubtitle = (record) =>
  [record?.productCode, record?.type, record?.unit].filter(Boolean).join(" · ");

const FREQUENCIES = ["WEEKLY", "MONTHLY", "QUARTERLY", "YEARLY"];
const EMPTY_ITEM = {
  productId: "",
  productLabel: "",
  quantity: "1",
  unitRate: "0",
  discountPercent: "0",
  gstRate: 18,
};

export default function RecurringInvoices() {
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [quickCustomerOpen, setQuickCustomerOpen] = useState(false);
  const [quickProductOpen, setQuickProductOpen] = useState(false);

  const [form, setForm] = useState({
    profileName: "",
    customerId: "",
    customerLabel: "",
    frequency: "MONTHLY",
    startDate: localDate(),
    endDate: "",
    taxMode: "INTRA_STATE",
    autoPost: false,
    updateStock: false,
    notes: "",
    items: [{ ...EMPTY_ITEM }],
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const recRes = await salesInvoiceApi.getRecurring();
      setProfiles(Array.isArray(recRes?.data?.data) ? recRes.data.data : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load recurring schedules");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const validItems = form.items.filter((it) => it.productId && Number(it.quantity) > 0);
    if (!form.profileName.trim() || !form.customerId || validItems.length === 0) {
      toast.error("Enter schedule name, customer, and at least one item");
      return;
    }

    try {
      setBusyId("create");
      await salesInvoiceApi.createRecurring({
        ...form,
        endDate: form.endDate || undefined,
        items: validItems.map((it) => ({
          productId: it.productId,
          quantity: Number(it.quantity) || 1,
          unitRate: Number(it.unitRate) || 0,
          discountPercent: Number(it.discountPercent) || 0,
          gstRate: Number(it.gstRate) || 0,
        })),
      });
      toast.success("Recurring invoice schedule created");
      setShowCreate(false);
      setForm({
        profileName: "",
        customerId: "",
        customerLabel: "",
        frequency: "MONTHLY",
        startDate: localDate(),
        endDate: "",
        taxMode: "INTRA_STATE",
        autoPost: false,
        updateStock: false,
        notes: "",
        items: [{ ...EMPTY_ITEM }],
      });
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create schedule");
    } finally {
      setBusyId("");
    }
  };

  return (
    <div style={{ padding: 20, maxWidth: 1180, margin: "0 auto" }}>
      <div className="dl-header" style={{ flexWrap: "wrap", alignItems: "center", marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <Button
            variant="secondary"
            icon={ArrowLeft}
            onClick={() => navigate(SALES_PATHS.list)}
          >
            Invoices
          </Button>
          <div className="dl-header-content">
            <h1 style={{ fontSize: 22, display: "flex", alignItems: "center", gap: 8 }}>
              <CalendarClock size={21} /> Recurring Invoices
            </h1>
            <p>Automate weekly, monthly, quarterly, or yearly retainers and subscription billing.</p>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button
            variant="secondary"
            icon={RefreshCw}
            loading={busyId === "runDue"}
            onClick={async () => {
              try {
                setBusyId("runDue");
                const res = await salesInvoiceApi.runDueRecurring();
                const d = res?.data || {};
                toast.success(
                  `Checked ${d.checked || 0} due schedule(s); generated ${d.generated?.length || 0} invoice(s).`,
                );
                await loadData();
              } catch (err) {
                toast.error(err?.response?.data?.message || "Failed to run due schedules");
              } finally {
                setBusyId("");
              }
            }}
          >
            Run Due Now
          </Button>

          <Button
            variant="primary"
            icon={Plus}
            onClick={() => setShowCreate((v) => !v)}
          >
            New Recurring Schedule
          </Button>
        </div>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="dl-card"
          style={{ padding: 18, marginBottom: 18, display: "flex", flexDirection: "column", gap: 14 }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}>
            <div>
              <label className="form-label">Schedule Name *</label>
              <input
                type="text"
                required
                className="form-input"
                placeholder="e.g. Monthly AMC Retainer"
                value={form.profileName}
                onChange={(e) => setForm((p) => ({ ...p, profileName: e.target.value }))}
              />
            </div>

            <div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, marginBottom: 4 }}>
                <label className="form-label" style={{ marginBottom: 0 }}>Customer *</label>
                <button
                  type="button"
                  className="quick-add-inline-btn"
                  onClick={() => setQuickCustomerOpen(true)}
                >
                  <Plus size={12} />
                  <span>New</span>
                </button>
              </div>
              <EntitySearchPicker
                placeholder="Search customer..."
                fetchOptions={fetchCustomerOptions}
                getOptionId={getCustomerId}
                getOptionLabel={getCustomerLabel}
                getOptionSubtitle={getCustomerSubtitle}
                selectedIds={form.customerId ? [form.customerId] : []}
                selectedLabel={form.customerLabel}
                onToggle={(id, record) => {
                  const nextId = id ? String(id) : "";
                  setForm((p) => ({
                    ...p,
                    customerId: nextId,
                    customerLabel: nextId && record ? getCustomerLabel(record) : "",
                  }));
                }}
                multiple={false}
                pageSize={20}
                debounceMs={300}
                emptyMessage="No active customers found."
              />
            </div>

            <div>
              <label className="form-label">Frequency</label>
              <select
                className="form-input"
                value={form.frequency}
                onChange={(e) => setForm((p) => ({ ...p, frequency: e.target.value }))}
              >
                {FREQUENCIES.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label">Start / First Run Date</label>
              <input
                type="date"
                className="form-input"
                value={form.startDate}
                onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6, gap: 8 }}>
              <label className="form-label" style={{ marginBottom: 0 }}>Items</label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="quick-add-inline-btn"
                  onClick={() => setQuickProductOpen(true)}
                >
                  <Plus size={12} />
                  <span>New Product</span>
                </button>
                <Button
                  variant="secondary"
                  size="small"
                  icon={Plus}
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      items: [...prev.items, { ...EMPTY_ITEM }],
                    }))
                  }
                >
                  Add Item
                </Button>
              </div>
            </div>

            {form.items.map((it, idx) => (
              <div
                key={idx}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                  marginTop: 8,
                  alignItems: "center",
                }}
              >
                <div style={{ flex: "2 1 260px", minWidth: 220 }}>
                  <EntitySearchPicker
                    placeholder="Search product or service..."
                    fetchOptions={fetchProductOptions}
                    getOptionId={getProductId}
                    getOptionLabel={getProductLabel}
                    getOptionSubtitle={getProductSubtitle}
                    selectedIds={it.productId ? [it.productId] : []}
                    selectedLabel={it.productLabel}
                    onToggle={(id, prod) => {
                      const pid = id ? String(id) : "";
                      setForm((prev) => ({
                        ...prev,
                        items: prev.items.map((row, i) =>
                          i === idx
                            ? pid && prod
                              ? {
                                  ...row,
                                  productId: pid,
                                  productLabel: getProductLabel(prod),
                                  unitRate: String(prod?.salePrice ?? row.unitRate),
                                  gstRate: prod?.gstRate ?? row.gstRate,
                                }
                              : { ...row, productId: "", productLabel: "" }
                            : row,
                        ),
                      }));
                    }}
                    multiple={false}
                    pageSize={20}
                    debounceMs={300}
                    emptyMessage="No active products found."
                  />
                </div>
                <input
                  type="number"
                  min="0.001"
                  step="any"
                  className="form-input"
                  style={{ flex: "1 1 85px", minWidth: 80 }}
                  value={it.quantity}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      items: prev.items.map((r, i) => (i === idx ? { ...r, quantity: e.target.value } : r)),
                    }))
                  }
                  placeholder="Qty"
                  title="Quantity"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-input"
                  style={{ flex: "1 1 105px", minWidth: 95 }}
                  value={it.unitRate}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      items: prev.items.map((r, i) => (i === idx ? { ...r, unitRate: e.target.value } : r)),
                    }))
                  }
                  placeholder="Rate ₹"
                  title="Unit Rate (₹)"
                />
                <input
                  type="number"
                  min="0"
                  max="28"
                  className="form-input"
                  style={{ flex: "1 1 85px", minWidth: 80 }}
                  value={it.gstRate}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      items: prev.items.map((r, i) => (i === idx ? { ...r, gstRate: e.target.value } : r)),
                    }))
                  }
                  placeholder="GST %"
                  title="GST %"
                />
                <Button
                  variant="secondary"
                  size="small"
                  icon={Trash2}
                  disabled={form.items.length <= 1}
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      items: prev.items.filter((_, i) => i !== idx),
                    }))
                  }
                  title="Remove line"
                />
              </div>
            ))}
          </div>

          <div style={{ display: "flex", gap: 18, flexWrap: "wrap", alignItems: "center", fontSize: 13 }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={form.autoPost}
                onChange={(e) => setForm((p) => ({ ...p, autoPost: e.target.checked }))}
              />
              Auto-Post generated invoice into accounts
            </label>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={form.updateStock}
                onChange={(e) => setForm((p) => ({ ...p, updateStock: e.target.checked }))}
              />
              Deduct inventory stock
            </label>
          </div>

          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={busyId === "create"}>
              Save Schedule
            </Button>
          </div>
        </form>
      )}

      <div className="dl-card">
        {loading ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--text-secondary)" }}>
            Loading recurring schedules...
          </div>
        ) : profiles.length === 0 ? (
          <div style={{ padding: 28, textAlign: "center", color: "var(--text-secondary)" }}>
            No recurring invoice schedules yet. Click &quot;New Recurring Schedule&quot; to set up repeat billing.
          </div>
        ) : (
          <div className="dl-table-wrapper">
            <table className="dl-table">
              <thead>
                <tr>
                  <th>Schedule</th>
                  <th>Customer</th>
                  <th>Frequency</th>
                  <th>Next Run</th>
                  <th>Last Invoice</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {profiles.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <strong>{p.profileName}</strong>
                      <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                        {p.items?.length || 0} item(s) · Generated {p.generatedCount || 0}x
                      </div>
                    </td>
                    <td>{p.customerName}</td>
                    <td>{p.frequency}</td>
                    <td>{new Date(p.nextRunDate).toLocaleDateString("en-IN")}</td>
                    <td>{p.lastInvoiceNumber || "—"}</td>
                    <td>
                      <StatusField value={p.status} />
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <Button
                          variant="primary"
                          size="small"
                          icon={Zap}
                          loading={busyId === p._id}
                          onClick={async () => {
                            try {
                              setBusyId(p._id);
                              const res = await salesInvoiceApi.generateRecurringNow(p._id);
                              toast.success(`Generated ${res?.data?.invoice?.invoiceNumber}`);
                              await loadData();
                            } catch (err) {
                              toast.error(err?.response?.data?.message || "Failed to generate invoice");
                            } finally {
                              setBusyId("");
                            }
                          }}
                        >
                          Generate Now
                        </Button>

                        {p.status !== "COMPLETED" && (
                          <Button
                            variant="secondary"
                            size="small"
                            icon={p.status === "ACTIVE" ? Pause : Play}
                            onClick={async () => {
                              const next = p.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
                              await salesInvoiceApi.toggleRecurringStatus(p._id, next);
                              await loadData();
                            }}
                          >
                            {p.status === "ACTIVE" ? "Pause" : "Resume"}
                          </Button>
                        )}

                        <Button
                          variant="danger"
                          size="small"
                          icon={Trash2}
                          onClick={async () => {
                            await salesInvoiceApi.deleteRecurring(p._id);
                            toast.success("Schedule removed");
                            await loadData();
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <QuickCustomerModal
        isOpen={quickCustomerOpen}
        onClose={() => setQuickCustomerOpen(false)}
        onSave={(created) =>
          setForm((p) => ({
            ...p,
            customerId: created._id,
            customerLabel: getCustomerLabel(created),
          }))
        }
      />

      <ProductModal
        isOpen={quickProductOpen}
        onClose={() => setQuickProductOpen(false)}
        onSave={(created) => {
          setForm((prev) => {
            const emptyIdx = prev.items.findIndex((row) => !row.productId);
            const filledRow = {
              productId: created._id,
              productLabel: getProductLabel(created),
              quantity: "1",
              unitRate: String(created.salePrice ?? 0),
              discountPercent: "0",
              gstRate: prev.taxMode === "NONE" ? 0 : (created.gstRate ?? 18),
            };
            if (emptyIdx >= 0) {
              return {
                ...prev,
                items: prev.items.map((row, idx) => (idx === emptyIdx ? filledRow : row)),
              };
            }
            return {
              ...prev,
              items: [...prev.items, filledRow],
            };
          });
        }}
      />
    </div>
  );
}
