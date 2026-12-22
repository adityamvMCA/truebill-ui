import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import {
  ArrowLeft,
  Barcode,
  ChevronDown,
  FileText,
  Plus,
  Save,
  ScanBarcode,
  Smartphone,
  StickyNote,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";

import toast from "react-hot-toast";

import api from "../../services/api";
import routes, { buildRoute } from "../../config/routes";

import Input from "../../components/common/Form/Input";
import Select from "../../components/common/Form/Select";
import Textarea from "../../components/common/Form/Textarea";
import Button from "../../components/common/Form/Button";
import SupplierRegistration from "../suppliers/SupplierRegistration";
import ProductModal from "../Products/ProductModal";
import ScanBarcodeModal from "../barcode/ScanBarcodeModal";
import ScanSessionPanel from "../barcode/ScanSessionPanel";
import useBarcodeEngine from "../barcode/useBarcodeEngine";
import useKeyboardWedge from "../barcode/useKeyboardWedge";
import { feedbackOk, feedbackUnknown } from "../barcode/feedback";
import UnknownBarcodeModal from "../sales/pos/UnknownBarcodeModal";

import EntitySearchPicker from "../../components/common/EntitySearchPicker/EntitySearchPicker";
import useKeyboardOpen from "../../hooks/useKeyboardOpen";

import "../../components/common/QuickCreate/QuickCreate.css";

import {
  GST_RATES,
  TAX_OPTIONS,
  EMPTY_TOTALS,
  addDays,
  calculatePreview,
  formatPaise,
  getErrors,
  loadAllPages,
  localDate,
} from "./purchaseBill.utils";

import TdsFields, {
  emptyTds,
  buildTdsPayload,
  validateTds,
} from "../accounting/tds/TdsFields";

import "../../styles/invoice-common1.css";
import "./PurchaseBillCreateResponsive.css";

/* ------------------------------------------------------------------ */
/* API references                                                      */
/* ------------------------------------------------------------------ */

const supplierApi = api.suppliers || api.supplier;
const productApi = api.products || api.product;
const goodsReceiptApi =
  api.goodsReceipts || api.goodsReceipt;
const quotationApi =
  api.supplierQuotations || api.supplierQuotation;

const SOURCE_OPTIONS = [
  {
    value: "DIRECT",
    label: "Direct (no reference)",
  },
  {
    value: "RECEIPT",
    label: "From Goods Receipt",
  },
  {
    value: "QUOTATION",
    label: "From Supplier Quotation",
  },
];

const VALID_TAX_MODES = [
  "NONE",
  "INTRA_STATE",
  "INTER_STATE",
];

const normalizeId = (value) => {
  if (!value) return "";

  if (typeof value === "object") {
    return String(value._id || value.id || "");
  }

  return String(value);
};

const text = (value) => String(value ?? "");

const normalizeTaxMode = (value) => {
  const mode = String(value || "NONE")
    .toUpperCase()
    .replace("INTRASTATE", "INTRA_STATE")
    .replace("INTERSTATE", "INTER_STATE");

  return VALID_TAX_MODES.includes(mode)
    ? mode
    : "NONE";
};

const errorMessages = (error) => {
  const messages = getErrors(error);

  return Array.isArray(messages) && messages.length
    ? messages
    : [
        error?.message ||
          "Something went wrong. Please try again.",
      ];
};

const parseListResponse = (response, key) => {
  const body = response?.data;

  const data = Array.isArray(body?.data)
    ? body.data
    : Array.isArray(body?.data?.[key])
      ? body.data[key]
      : Array.isArray(body?.[key])
        ? body[key]
        : Array.isArray(body)
          ? body
          : [];

  const pagination =
    body?.pagination || body?.data?.pagination;

  const total = Number(
    pagination?.total ??
      pagination?.totalRecords ??
      pagination?.totalItems ??
      data.length,
  );

  return {
    data,
    total: Number.isFinite(total)
      ? Math.max(0, total)
      : data.length,
  };
};

const supplierLabel = (supplier) =>
  supplier
    ? `${supplier.supplierName || "Supplier"}${
        supplier.supplierCode
          ? ` (${supplier.supplierCode})`
          : ""
      }`
    : "";

/* ------------------------------------------------------------------ */
/* Stable picker callbacks                                             */
/* ------------------------------------------------------------------ */

const fetchSupplierOptions = async ({
  search,
  page,
  limit,
}) => {
  if (typeof supplierApi?.getAll !== "function") {
    throw new Error(
      "Supplier API getAll method is not configured.",
    );
  }

  const response = await supplierApi.getAll({
    search,
    page,
    limit,
    status: "Active",
  });

  return parseListResponse(response, "suppliers");
};

const fetchProductOptions = async ({
  search,
  page,
  limit,
}) => {
  if (typeof productApi?.getAll !== "function") {
    throw new Error(
      "Product API getAll method is not configured.",
    );
  }

  const response = await productApi.getAll({
    search,
    page,
    limit,
    status: "ACTIVE",
  });

  return parseListResponse(response, "products");
};

const getSupplierOptionId = (record) =>
  normalizeId(record);

const getSupplierOptionLabel = (record) =>
  record.supplierName ||
  record.supplierCode ||
  "Supplier";

const getSupplierOptionSubtitle = (record) =>
  [record.supplierCode, record.gstNo]
    .filter(Boolean)
    .join(" · ");

const getProductOptionId = (record) =>
  normalizeId(record);

const getProductOptionLabel = (record) =>
  record.name || record.productCode || "Product";

const getProductOptionSubtitle = (record) =>
  [record.productCode, record.type, record.unit]
    .filter(Boolean)
    .join(" · ");

/* ------------------------------------------------------------------ */
/* Selected-record lookup only                                         */
/* ------------------------------------------------------------------ */

async function fetchRecordsByIds(apiObject, key, ids) {
  if (typeof apiObject?.getAll !== "function") {
    throw new Error(`${key} API is not configured.`);
  }

  const uniqueIds = [
    ...new Set(
      ids.map(normalizeId).filter(Boolean),
    ),
  ];

  const found = {};

  for (
    let start = 0;
    start < uniqueIds.length;
    start += 100
  ) {
    const chunk = uniqueIds.slice(start, start + 100);
    const requested = new Set(chunk);

    const response = await apiObject.getAll({
      ids: chunk.join(","),
      page: 1,
      limit: 100,
    });

    const { data } = parseListResponse(response, key);

    for (const record of data) {
      const id = normalizeId(record);

      // Do not accept unrelated records if ids is ignored.
      if (requested.has(id)) {
        found[id] = record;
      }
    }
  }

  return found;
}

/* ------------------------------------------------------------------ */
/* Initial state                                                       */
/* ------------------------------------------------------------------ */

const initialForm = () => {
  const today = localDate();

  return {
    supplierId: "",
    supplierInvoiceNumber: "",
    billDate: today,
    dueDate: today,
    paymentTerms: "Due on Receipt",
    taxMode: "NONE",
    updateStock: false,
    notes: "",
  };
};

let rowCounter = 0;

const newItem = () => ({
  rowId: `purchase-item-${++rowCounter}`,
  productId: "",
  productName: "",
  productCode: "",
  productType: "",
  unit: "",
  hsnSacCode: "",
  quantity: "1",
  unitRate: "0",
  discountPercent: "0",
  gstRate: 0,
  taxCreditEligible: false,
});

const itemSnapshot = (items) =>
  items.map((item) => ({
    productId: item.productId,
    quantity: item.quantity,
    unitRate: item.unitRate,
    discountPercent: item.discountPercent,
    gstRate: item.gstRate,
    taxCreditEligible: item.taxCreditEligible,
  }));

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

function PurchaseBillCreate1() {
  const navigate = useNavigate();
  const keyboardOpen = useKeyboardOpen();

  const [form, setForm] = useState(initialForm);
  const [items, setItems] = useState(() => [newItem()]);
  const [tds, setTds] = useState(emptyTds);

  const [supplierRecords, setSupplierRecords] =
    useState({});

  const [productCache, setProductCache] = useState({});

  const [errors, setErrors] = useState([]);
  const [showNotes, setShowNotes] = useState(false);
  const [saving, setSaving] = useState(false);

  const [uncertainResult, setUncertainResult] =
    useState(false);

  const [sourceType, setSourceType] =
    useState("DIRECT");

  const [receipts, setReceipts] = useState([]);
  const [receiptId, setReceiptId] = useState("");

  const [quotations, setQuotations] = useState([]);
  const [quotationNumber, setQuotationNumber] =
    useState("");

  const [sourceOptionsLoading, setSourceOptionsLoading] =
    useState(false);

  const [applyingSource, setApplyingSource] =
    useState(false);

  const [sourceReloadKey, setSourceReloadKey] =
    useState(0);

  const [sourceListError, setSourceListError] =
    useState("");

  const [quickSupplierOpen, setQuickSupplierOpen] =
    useState(false);
  const [quickProductOpen, setQuickProductOpen] =
    useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanQuery, setScanQuery] = useState("");
  const [showMobileScan, setShowMobileScan] = useState(false);
  const [mobileScanKey, setMobileScanKey] = useState(0);
  const [unknownBarcodeModal, setUnknownBarcodeModal] = useState({
    open: false,
    barcode: "",
    quantity: 1,
  });
  const appliedScanQuantitiesRef = useRef(new Map());

  const submitLock = useRef(false);
  const sourceLock = useRef(false);
  const mountedRef = useRef(false);
  const sourceRequestRef = useRef(0);
  const sourceListRequestRef = useRef(0);

  const selectedSupplier =
    supplierRecords[form.supplierId] || null;

  const linkedToReceipt =
    sourceType === "RECEIPT" && Boolean(receiptId);

  const disabled =
    saving || applyingSource || uncertainResult;

  const initialSnapshot = useRef(
    JSON.stringify({
      form,
      items: itemSnapshot(items),
      tds,
      sourceType,
      receiptId,
      quotationNumber,
    }),
  );

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      sourceRequestRef.current += 1;
      sourceListRequestRef.current += 1;
    };
  }, []);

  /* ---------------------------------------------------------------- */
  /* Load source-document options only                                 */
  /* Suppliers/products are searched on demand by the pickers.          */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    const requestId = ++sourceListRequestRef.current;
    let active = true;

    setReceipts([]);
    setQuotations([]);
    setSourceListError("");

    if (
      sourceType === "DIRECT" ||
      (
        sourceType === "RECEIPT" &&
        !form.supplierId
      )
    ) {
      setSourceOptionsLoading(false);
      return undefined;
    }

    const loadSources = async () => {
      setSourceOptionsLoading(true);

      try {
        if (sourceType === "RECEIPT") {
          const records = await loadAllPages(
            goodsReceiptApi,
            "goodsReceipts",
            {
              supplierId: form.supplierId,
              status: "CREATED",
            },
          );

          if (
            active &&
            requestId === sourceListRequestRef.current
          ) {
            setReceipts(records);
          }
        } else {
          const records = await loadAllPages(
            quotationApi,
            "quotations",
            form.supplierId
              ? { supplierId: form.supplierId }
              : {},
          );

          if (
            active &&
            requestId === sourceListRequestRef.current
          ) {
            setQuotations(records);
          }
        }
      } catch (error) {
        if (
          !active ||
          requestId !== sourceListRequestRef.current
        ) {
          return;
        }

        const messages = errorMessages(error);

        setSourceListError(messages[0]);
        toast.error(messages[0]);
      } finally {
        if (
          active &&
          requestId === sourceListRequestRef.current
        ) {
          setSourceOptionsLoading(false);
        }
      }
    };

    loadSources();

    return () => {
      active = false;
    };
  }, [
    sourceType,
    form.supplierId,
    sourceReloadKey,
  ]);

  /* ---------------------------------------------------------------- */
  /* Derived data                                                      */
  /* ---------------------------------------------------------------- */

  const productMap = useMemo(() => {
    const map = new Map();

    for (const item of items) {
      if (!item.productId) continue;

      map.set(item.productId, {
        _id: item.productId,
        name: item.productName,
        productCode: item.productCode,
        type: item.productType,
        unit: item.unit,
        hsnSacCode: item.hsnSacCode,
      });
    }

    for (const [id, product] of Object.entries(productCache)) {
      map.set(id, product);
    }

    return map;
  }, [items, productCache]);

  const previews = useMemo(
    () =>
      items.map((item) =>
        calculatePreview(item, form.taxMode),
      ),
    [items, form.taxMode],
  );

  const totals = useMemo(
    () =>
      previews.reduce(
        (result, preview) => {
          for (const key of Object.keys(EMPTY_TOTALS)) {
            result[key] += preview[key];
          }

          return result;
        },
        { ...EMPTY_TOTALS },
      ),
    [previews],
  );

  const quotationOptions = useMemo(
    () =>
      quotations
        .filter(
          (record) =>
            !form.supplierId ||
            normalizeId(record.supplierId) ===
              form.supplierId,
        )
        .map((record) => ({
          value: record.quotationNumber,
          label: `${record.quotationNumber}${
            record.supplierName
              ? ` — ${record.supplierName}`
              : ""
          }`,
        })),
    [quotations, form.supplierId],
  );

  const isDirty =
    JSON.stringify({
      form,
      items: itemSnapshot(items),
      tds,
      sourceType,
      receiptId,
      quotationNumber,
    }) !== initialSnapshot.current;

  const address = selectedSupplier
    ? [
        selectedSupplier.billingAddress,
        selectedSupplier.city,
        selectedSupplier.state,
        selectedSupplier.pincode,
        selectedSupplier.country,
      ]
        .filter(Boolean)
        .join(", ")
    : "";

  /* ---------------------------------------------------------------- */
  /* Form handlers                                                     */
  /* ---------------------------------------------------------------- */

  const handleFieldChange = (event) => {
    if (disabled) return;

    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrors([]);
  };

  const selectSupplier = (supplierId, supplierRecord) => {
    if (disabled || linkedToReceipt) return;

    const id = supplierId ? String(supplierId) : "";

    sourceRequestRef.current += 1;

    if (id && supplierRecord) {
      setSupplierRecords((previous) => ({
        ...previous,
        [id]: supplierRecord,
      }));
    }

    setForm((previous) => ({
      ...previous,
      supplierId: id,
      paymentTerms:
        supplierRecord?.paymentTerms ||
        "Due on Receipt",
      dueDate: addDays(
        previous.billDate,
        supplierRecord?.creditDays || 0,
      ),
    }));

    setReceiptId("");
    setQuotationNumber("");

    if (sourceType !== "DIRECT") {
      setItems([newItem()]);
    } else {
      setItems((previous) =>
        previous.map((item) => ({
          ...item,
          taxCreditEligible: false,
        })),
      );
    }

    // Do not carry a supplier-specific TDS selection to another supplier.
    setTds(emptyTds());
    setErrors([]);
  };

  const handleTaxModeChange = (event) => {
    if (disabled) return;

    const taxMode = event.target.value;

    setForm((previous) => ({
      ...previous,
      taxMode,
    }));

    setItems((previous) =>
      previous.map((item) => ({
        ...item,
        gstRate:
          taxMode === "NONE"
            ? 0
            : (
                productCache[item.productId]?.gstRate ??
                item.gstRate ??
                0
              ),
        taxCreditEligible: false,
      })),
    );

    setErrors([]);
  };

  const updateItem = (rowId, field, value) => {
    if (disabled) return;

    if (linkedToReceipt && field === "quantity") {
      return;
    }

    setItems((previous) =>
      previous.map((item) => {
        if (item.rowId !== rowId) return item;

        return {
          ...item,
          [field]: value,
          ...(field === "gstRate" && Number(value) === 0
            ? { taxCreditEligible: false }
            : {}),
        };
      }),
    );

    setErrors([]);
  };

  const selectProduct = (
    rowId,
    productId,
    productRecord,
  ) => {
    if (disabled || linkedToReceipt) return;

    const id = productId ? String(productId) : "";

    if (
      id &&
      items.some(
        (item) =>
          item.rowId !== rowId &&
          item.productId === id,
      )
    ) {
      toast.error(
        "This product is already included in the bill.",
      );
      return;
    }

    if (id && productRecord) {
      setProductCache((previous) => ({
        ...previous,
        [id]: productRecord,
      }));
    }

    setItems((previous) =>
      previous.map((item) => {
        if (item.rowId !== rowId) return item;

        if (id && item.productId === id) {
          return item;
        }

        return {
          ...item,
          productId: id,
          productName: productRecord?.name || "",
          productCode: productRecord?.productCode || "",
          productType: productRecord?.type || "",
          unit: productRecord?.unit || "",
          hsnSacCode: productRecord?.hsnSacCode || "",
          unitRate: String(
            productRecord?.purchasePrice ?? 0,
          ),
          gstRate:
            form.taxMode === "NONE"
              ? 0
              : (productRecord?.gstRate ?? 0),
          taxCreditEligible: false,
        };
      }),
    );

    setErrors([]);
  };

  const addItem = () => {
    if (
      disabled ||
      linkedToReceipt ||
      items.length >= 200
    ) {
      return;
    }

    setItems((previous) => [...previous, newItem()]);
    setErrors([]);
  };

  const removeItem = (rowId) => {
    if (
      disabled ||
      linkedToReceipt ||
      items.length <= 1
    ) {
      return;
    }

    setItems((previous) =>
      previous.filter((item) => item.rowId !== rowId),
    );

    setErrors([]);
  };

  const handleBarcodeFound = useCallback(
    (hit = {}) => {
      const product = hit?.product || hit;
      if (!product?._id) return;
      const pId = String(product._id);
      const qtyToAdd =
        Number(hit.quantity) ||
        (Number(hit.multiplier) || 1) * (Number(hit.packaging?.conversionQuantity) || 1);

      setProductCache((previous) => ({
        ...previous,
        [pId]: product,
      }));

      setItems((previous) => {
        const existingIdx = previous.findIndex((it) => it.productId === pId);
        if (existingIdx !== -1) {
          return previous.map((it, idx) =>
            idx === existingIdx
              ? { ...it, quantity: String((Number(it.quantity) || 0) + qtyToAdd) }
              : it,
          );
        }

        const hasOnlyEmptyRow = previous.length === 1 && !previous[0].productId;
        const newRow = {
          ...newItem(),
          productId: pId,
          productName: product.name || "",
          productCode: product.productCode || "",
          productType: product.type || "GOODS",
          unit: product.unit || "NOS",
          hsnSacCode: product.hsnSacCode || "",
          quantity: String(qtyToAdd),
          unitRate: String(product.purchasePrice ?? product.salePrice ?? 0),
          discountPercent: "0",
          gstRate: form.taxMode === "NONE" ? 0 : (product.gstRate ?? 0),
          taxCreditEligible: false,
        };

        return hasOnlyEmptyRow ? [newRow] : [...previous, newRow];
      });

      setErrors([]);
      toast.success(`Scanned: ${product.name} (+${qtyToAdd})`);
    },
    [form.taxMode],
  );

  const quickScanEngine = useBarcodeEngine({
    enabled: !disabled && !linkedToReceipt,
    onFound: (hit) => {
      feedbackOk();
      handleBarcodeFound(hit);
    },
    onUnknown: ({ barcode, multiplier }) => {
      feedbackUnknown();
      setUnknownBarcodeModal({
        open: true,
        barcode: barcode || "",
        quantity: Number(multiplier) || 1,
      });
    },
  });

  useKeyboardWedge(
    (code) => {
      if (
        disabled ||
        linkedToReceipt ||
        scanOpen ||
        showMobileScan ||
        unknownBarcodeModal.open ||
        quickSupplierOpen ||
        quickProductOpen
      ) {
        return;
      }
      const prefix = scanQuery.trim().endsWith("*") ? scanQuery.trim() : "";
      if (prefix) setScanQuery("");
      quickScanEngine(`${prefix}${code}`, "wedge");
    },
    { enabled: !disabled && !linkedToReceipt },
  );

  const applyScanLines = useCallback(
    (lines) => {
      if (!Array.isArray(lines)) return;
      lines.forEach((line) => {
        if (!line?.productId) return;
        const lineKey = String(line.itemId || line.productId);
        const totalQty = Math.max(0.001, Number(line.quantity) || 1);
        const applied = appliedScanQuantitiesRef.current.get(lineKey) || 0;
        const delta = totalQty - applied;
        if (delta <= 0) return;
        appliedScanQuantitiesRef.current.set(lineKey, totalQty);
        handleBarcodeFound({
          product: {
            _id: line.productId,
            name: line.name || line.barcode,
            productCode: line.productCode || "",
            type: line.productType || "GOODS",
            unit: line.unit || "NOS",
            purchasePrice: line.purchasePrice ?? line.salePrice ?? 0,
            gstRate: line.gstRate ?? 0,
          },
          quantity: delta,
        });
      });
    },
    [handleBarcodeFound],
  );

  const endScanSession = useCallback(() => {
    appliedScanQuantitiesRef.current.clear();
    setShowMobileScan(false);
    setMobileScanKey((k) => k + 1);
  }, []);

  /* ---------------------------------------------------------------- */
  /* Source helpers                                                    */
  /* ---------------------------------------------------------------- */

  const resolveSourceProducts = async (lines) => {
    const records = { ...productCache };

    for (const line of lines) {
      const product = line.productId;

      if (
        product &&
        typeof product === "object" &&
        product.name
      ) {
        records[normalizeId(product)] = product;
      }
    }

    const missingIds = lines
      .map((line) => normalizeId(line.productId))
      .filter((id) => id && !records[id]);

    if (missingIds.length) {
      const fetched = await fetchRecordsByIds(
        productApi,
        "products",
        missingIds,
      );

      Object.assign(records, fetched);
    }

    const unavailable = lines.filter((line) => {
      const product =
        records[normalizeId(line.productId)];

      return (
        !product ||
        product.isDeleted ||
        (
          product.status !== undefined &&
          product.status !== "ACTIVE"
        )
      );
    });

    /*
     * Do not silently skip receipt lines. A receipt-linked bill
     * must keep the complete receipt item set.
     */
    if (unavailable.length) {
      throw new Error(
        `Cannot load all source products: ${unavailable
          .map(
            (line) =>
              line.productName ||
              normalizeId(line.productId),
          )
          .join(", ")}. Check product availability and ids lookup support.`,
      );
    }

    return records;
  };

  const linesToItems = (lines, taxMode, records) =>
    lines.map((line) => {
      const productId =
        normalizeId(line.productId);

      const product = records[productId];

      const rate =
        line.unitRatePaise != null
          ? line.unitRatePaise / 100
          : (
              line.unitRate ??
              product?.purchasePrice ??
              0
            );

      return {
        ...newItem(),
        productId,
        productName:
          line.productName || product?.name || "",
        productCode:
          line.productCode || product?.productCode || "",
        productType:
          line.productType || product?.type || "",
        unit: line.unit || product?.unit || "",
        hsnSacCode:
          line.hsnSacCode || product?.hsnSacCode || "",
        quantity: String(line.quantity ?? 1),
        unitRate: String(rate),
        discountPercent: String(
          line.discountPercent ?? 0,
        ),
        gstRate:
          taxMode === "NONE"
            ? 0
            : (
                line.gstRate ??
                product?.gstRate ??
                0
              ),
        taxCreditEligible: false,
      };
    });

  const handleSourceTypeChange = (event) => {
    if (disabled) return;

    sourceRequestRef.current += 1;

    setSourceType(event.target.value);
    setReceiptId("");
    setQuotationNumber("");
    setItems([newItem()]);

    setForm((previous) => ({
      ...previous,
      updateStock: false,
    }));

    setErrors([]);
  };

  const handleReceiptChange = async (event) => {
    if (disabled || sourceLock.current) return;

    const id = event.target.value;

    if (!id) {
      sourceRequestRef.current += 1;
      setReceiptId("");
      setItems([newItem()]);
      setErrors([]);
      return;
    }

    const receipt = receipts.find(
      (record) => normalizeId(record) === id,
    );

    if (
      !receipt ||
      !Array.isArray(receipt.items) ||
      receipt.items.length < 1 ||
      receipt.items.length > 200
    ) {
      toast.error(
        "The selected receipt does not contain a valid item list.",
      );
      return;
    }

    const receiptSupplierId =
      normalizeId(receipt.supplierId);

    if (
      receiptSupplierId &&
      receiptSupplierId !== form.supplierId
    ) {
      toast.error(
        "This receipt belongs to a different supplier.",
      );
      return;
    }

    const requestId = ++sourceRequestRef.current;

    sourceLock.current = true;
    setApplyingSource(true);
    setErrors([]);

    try {
      const records =
        await resolveSourceProducts(receipt.items);

      if (
        !mountedRef.current ||
        requestId !== sourceRequestRef.current
      ) {
        return;
      }

      setProductCache(records);

      setItems(
        linesToItems(
          receipt.items,
          form.taxMode,
          records,
        ),
      );

      setReceiptId(id);

      setForm((previous) => ({
        ...previous,
        updateStock: false,
      }));
    } catch (error) {
      if (
        mountedRef.current &&
        requestId === sourceRequestRef.current
      ) {
        const messages = errorMessages(error);

        setErrors(messages);
        toast.error(messages[0]);
      }
    } finally {
      sourceLock.current = false;

      if (
        mountedRef.current &&
        requestId === sourceRequestRef.current
      ) {
        setApplyingSource(false);
      }
    }
  };

  const handleQuotationChange = async (event) => {
    if (disabled || sourceLock.current) return;

    const number = event.target.value;

    if (!number) {
      sourceRequestRef.current += 1;
      setQuotationNumber("");
      setItems([newItem()]);
      setErrors([]);
      return;
    }

    const requestId = ++sourceRequestRef.current;

    sourceLock.current = true;
    setApplyingSource(true);
    setErrors([]);

    try {
      const response =
        await quotationApi.getByNumber(number);

      const quotation =
        response?.data?.quotation ||
        response?.data?.data;

      if (
        !quotation ||
        !Array.isArray(quotation.items) ||
        quotation.items.length < 1 ||
        quotation.items.length > 200
      ) {
        throw new Error(
          "Quotation not found or its item list is invalid.",
        );
      }

      const supplierId =
        normalizeId(quotation.supplierId);

      let supplier = supplierRecords[supplierId];

      if (
        quotation.supplierId &&
        typeof quotation.supplierId === "object" &&
        quotation.supplierId.supplierName
      ) {
        supplier = quotation.supplierId;
      }

      // Retrieve accounting details if a populated snapshot is incomplete.
      if (!supplier || !supplier.ledgerId) {
        const fetched = await fetchRecordsByIds(
          supplierApi,
          "suppliers",
          [supplierId],
        );

        supplier = fetched[supplierId] || supplier;
      }

      if (
        !supplier ||
        supplier.isDeleted ||
        (
          supplier.status !== undefined &&
          supplier.status !== "Active"
        )
      ) {
        throw new Error(
          "The quotation's supplier could not be loaded or is inactive.",
        );
      }

      const records =
        await resolveSourceProducts(quotation.items);

      if (
        !mountedRef.current ||
        requestId !== sourceRequestRef.current
      ) {
        return;
      }

      const taxMode =
        normalizeTaxMode(quotation.taxMode);

      setSupplierRecords((previous) => ({
        ...previous,
        [supplierId]: supplier,
      }));

      setProductCache(records);

      setForm((previous) => ({
        ...previous,
        supplierId,
        taxMode,
        paymentTerms:
          supplier.paymentTerms ||
          previous.paymentTerms,
        dueDate: addDays(
          previous.billDate,
          supplier.creditDays || 0,
        ),
        notes: quotation.notes || previous.notes,
      }));

      setItems(
        linesToItems(
          quotation.items,
          taxMode,
          records,
        ),
      );

      setQuotationNumber(number);
      setTds(emptyTds());

      toast.success(
        `Loaded items from ${number}. Review before creating.`,
      );
    } catch (error) {
      if (
        mountedRef.current &&
        requestId === sourceRequestRef.current
      ) {
        const messages = errorMessages(error);

        setErrors(messages);
        toast.error(messages[0]);
      }
    } finally {
      sourceLock.current = false;

      if (
        mountedRef.current &&
        requestId === sourceRequestRef.current
      ) {
        setApplyingSource(false);
      }
    }
  };

  /* ---------------------------------------------------------------- */
  /* Validation                                                        */
  /* ---------------------------------------------------------------- */

  const validateForm = () => {
    const messages = [];

    if (sourceType === "RECEIPT" && !receiptId) {
      messages.push(
        "Select a Goods Receipt, or switch to Direct.",
      );
    }

    if (
      sourceType === "QUOTATION" &&
      !quotationNumber
    ) {
      messages.push(
        "Select a Supplier Quotation, or switch to Direct.",
      );
    }

    if (!selectedSupplier) {
      messages.push("Select a supplier.");
    } else {
      if (
        selectedSupplier.isDeleted ||
        (
          selectedSupplier.status !== undefined &&
          selectedSupplier.status !== "Active"
        )
      ) {
        messages.push(
          "The selected supplier is inactive or deleted.",
        );
      }

      if (!selectedSupplier.ledgerId) {
        messages.push(
          "The selected supplier has no linked accounting ledger.",
        );
      }
    }

    if (!form.supplierInvoiceNumber.trim()) {
      messages.push(
        "Supplier invoice number is required.",
      );
    }

    if (!form.billDate || !form.dueDate) {
      messages.push(
        "Bill date and due date are required.",
      );
    } else if (form.dueDate < form.billDate) {
      messages.push(
        "Due date cannot be before bill date.",
      );
    }

    if (items.length < 1 || items.length > 200) {
      messages.push("Add between 1 and 200 items.");
    }

    const ids = items
      .map((item) => item.productId)
      .filter(Boolean);

    if (new Set(ids).size !== ids.length) {
      messages.push(
        "A product can appear only once in a bill.",
      );
    }

    items.forEach((item, index) => {
      const product = productCache[item.productId];

      if (
        !item.productId ||
        !product ||
        product.isDeleted ||
        (
          product.status !== undefined &&
          product.status !== "ACTIVE"
        )
      ) {
        messages.push(
          `Select an active product for item ${index + 1}.`,
        );
      } else if (!previews[index]?.valid) {
        messages.push(
          `Check quantity, rate, discount, and GST for item ${index + 1}.`,
        );
      }

      if (
        item.taxCreditEligible &&
        !selectedSupplier?.gstNo
      ) {
        messages.push(
          `Supplier GSTIN is required for item ${index + 1} input credit.`,
        );
      }
    });

    if (
      Object.values(totals).some(
        (amount) =>
          !Number.isSafeInteger(amount) ||
          amount < 0,
      )
    ) {
      messages.push(
        "The bill amounts exceed the supported range.",
      );
    }

    if (totals.total <= 0) {
      messages.push(
        "A purchase bill must have a positive total.",
      );
    }

    const tdsError = validateTds(tds);

    if (tdsError) {
      messages.push(tdsError);
    }

    return messages;
  };

  /* ---------------------------------------------------------------- */
  /* Save and navigation                                               */
  /* ---------------------------------------------------------------- */

  const saveBill = async () => {
    if (
      disabled ||
      submitLock.current ||
      sourceLock.current
    ) {
      return;
    }

    const messages = validateForm();

    if (messages.length) {
      setErrors(messages);
      toast.error(messages[0]);
      return;
    }

    submitLock.current = true;
    setSaving(true);
    setErrors([]);

    let savedBill;

    try {
      const payload = {
        supplierId: form.supplierId,
        supplierInvoiceNumber:
          form.supplierInvoiceNumber.trim(),
        billDate: form.billDate,
        dueDate: form.dueDate,
        paymentTerms:
          form.paymentTerms.trim() || "Due on Receipt",
        taxMode: form.taxMode,

        tds: buildTdsPayload(tds),

        updateStock: linkedToReceipt
          ? false
          : form.updateStock,

        ...(linkedToReceipt
          ? { sourceGoodsReceiptId: receiptId }
          : {}),

        items: items.map((item) => ({
          productId: item.productId,
          quantity: Number(item.quantity),
          unitRate: Number(item.unitRate),
          discountPercent: Number(
            item.discountPercent,
          ),
          gstRate:
            form.taxMode === "NONE"
              ? 0
              : Number(item.gstRate),
          taxCreditEligible:
            form.taxMode !== "NONE" &&
            Number(item.gstRate) > 0 &&
            Boolean(item.taxCreditEligible),
        })),

        notes: form.notes.trim() || null,
        action: "SAVE_AND_POST",
      };

      const response =
        await api.purchaseBills.create(payload);

      savedBill = response?.data?.bill;

      if (
        !savedBill?.billNumber ||
        savedBill.status !== "POSTED" ||
        !savedBill.journalId
      ) {
        throw new Error(
          "The server did not confirm a posted purchase bill. Check the bill list before submitting again.",
        );
      }
    } catch (error) {
      if (!mountedRef.current) return;

      const status = error?.response?.status;

      if (!status || status >= 500 || status === 408) {
        setUncertainResult(true);
      }

      const messages = errorMessages(error);

      setErrors(messages);
      toast.error(messages[0]);
      return;
    } finally {
      submitLock.current = false;

      if (mountedRef.current) {
        setSaving(false);
      }
    }

    if (!mountedRef.current) return;

    toast.success(
      `${savedBill.billNumber} created and posted successfully`,
    );

    navigate(
      buildRoute(routes.purchase.viewInvoice, {
        billNumber: encodeURIComponent(savedBill.billNumber),
      }),
      { replace: true },
    );
  };

  const exitPage = () => {
    if (
      submitLock.current ||
      sourceLock.current
    ) {
      return;
    }

    const message = uncertainResult
      ? "Open Purchase Bills to verify whether this bill was created?"
      : "Discard this purchase bill and leave?";

    if (
      (isDirty || uncertainResult) &&
      !window.confirm(message)
    ) {
      return;
    }

    navigate(routes.purchase.invoices);
  };

  const actionButtons = (
    <Button
      type="button"
      icon={Save}
      disabled={disabled}
      loading={saving}
      onClick={saveBill}
    >
      {saving
        ? "Creating..."
        : "Create Purchase Bill"}
    </Button>
  );

  /* ---------------------------------------------------------------- */
  /* Render                                                            */
  /* ---------------------------------------------------------------- */

  return (
    <div
      className={`doc-page purchase-bill-document-page ${
        keyboardOpen ? "is-keyboard-open" : ""
      }`}
    >
      <form
        noValidate
        onSubmit={(event) => event.preventDefault()}
      >
        <header className="doc-header">
          <div className="doc-header-left">
            <Button
              type="button"
              variant="secondary"
              icon={ArrowLeft}
              disabled={saving || applyingSource}
              onClick={exitPage}
            >
              Exit
            </Button>

            <div className="doc-title">
              <FileText size={18} />
              <span>Create Purchase Bill</span>
            </div>
          </div>

          <div className="doc-header-actions">
            {actionButtons}
          </div>
        </header>

        {(applyingSource ||
          sourceListError ||
          errors.length > 0) && (
          <div className="doc-alerts">
            {applyingSource && (
              <div className="doc-alert" role="status">
                Loading selected source and product details...
              </div>
            )}

            {sourceListError && (
              <div
                className="doc-alert doc-alert-error"
                role="alert"
              >
                <p>{sourceListError}</p>

                <Button
                  type="button"
                  variant="secondary"
                  disabled={applyingSource || saving}
                  onClick={() =>
                    setSourceReloadKey(
                      (value) => value + 1,
                    )
                  }
                >
                  Retry Source Loading
                </Button>
              </div>
            )}

            {errors.length > 0 && (
              <div
                className="doc-alert doc-alert-error"
                role="alert"
              >
                <strong>
                  Please review the following
                </strong>

                <ul>
                  {errors.map((message, index) => (
                    <li key={`${index}-${message}`}>
                      {message}
                    </li>
                  ))}
                </ul>

                {uncertainResult && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={exitPage}
                  >
                    Check Purchase Bills
                  </Button>
                )}
              </div>
            )}
          </div>
        )}

        <fieldset
          className="doc-fieldset"
          disabled={disabled}
        >
          <main className="doc-main">
            <section className="doc-top">
              <div className="doc-panel doc-party-panel">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <h2 className="doc-panel-title" style={{ margin: 0 }}>
                    Bill From
                  </h2>

                  <button
                    type="button"
                    className="quick-add-inline-btn"
                    disabled={disabled || linkedToReceipt}
                    onClick={() => setQuickSupplierOpen(true)}
                  >
                    <UserPlus size={14} />
                    <span>+ New Supplier</span>
                  </button>
                </div>

                <EntitySearchPicker
                  label="Supplier"
                  placeholder="Search name, code, GSTIN..."
                  fetchOptions={fetchSupplierOptions}
                  getOptionId={getSupplierOptionId}
                  getOptionLabel={getSupplierOptionLabel}
                  getOptionSubtitle={
                    getSupplierOptionSubtitle
                  }
                  selectedIds={
                    form.supplierId
                      ? [form.supplierId]
                      : []
                  }
                  selectedLabel={
                    supplierLabel(selectedSupplier)
                  }
                  onToggle={selectSupplier}
                  multiple={false}
                  disabled={disabled || linkedToReceipt}
                  pageSize={20}
                  debounceMs={350}
                  emptyMessage="No matching suppliers found."
                />

                {selectedSupplier && (
                  <div className="doc-party-card">
                    <div className="doc-avatar">
                      {selectedSupplier.supplierName
                        ?.charAt(0)
                        .toUpperCase() || "S"}
                    </div>

                    <div className="doc-party-copy">
                      <h3>
                        {selectedSupplier.supplierName}
                      </h3>

                      <p>
                        {selectedSupplier.supplierCode}
                      </p>

                      <p>
                        <span>Address:</span>{" "}
                        {address || "Not provided"}
                      </p>

                      <p>
                        <span>GSTIN:</span>{" "}
                        {selectedSupplier.gstNo ||
                          "Not provided"}
                      </p>

                      <p>
                        <span>Phone:</span>{" "}
                        {selectedSupplier.phone ||
                          "Not provided"}
                      </p>
                    </div>
                  </div>
                )}

                {linkedToReceipt && (
                  <p className="doc-note">
                    Supplier, products, and quantities are
                    locked to the selected Goods Receipt.
                    Clear the receipt to change the supplier.
                  </p>
                )}
              </div>

              <div className="doc-panel">
                <h2 className="doc-panel-title">
                  Bill Details
                </h2>

                <div className="doc-fields-grid">
                  <Select
                    label="Create From"
                    name="sourceType"
                    value={sourceType}
                    options={SOURCE_OPTIONS}
                    onChange={handleSourceTypeChange}
                  />

                  {sourceType === "RECEIPT" && (
                    <Select
                      label="Goods Receipt"
                      name="receiptId"
                      value={receiptId}
                      placeholder={
                        !form.supplierId
                          ? "Select supplier first"
                          : sourceOptionsLoading
                            ? "Loading receipts..."
                            : "Select receipt"
                      }
                      options={receipts.map(
                        (receipt) => ({
                          value: normalizeId(receipt),
                          label:
                            receipt.receiptNumber ||
                            receipt.grnNumber ||
                            normalizeId(receipt),
                        }),
                      )}
                      onChange={handleReceiptChange}
                      disabled={
                        !form.supplierId ||
                        sourceOptionsLoading ||
                        disabled
                      }
                    />
                  )}

                  {sourceType === "QUOTATION" && (
                    <Select
                      label="Supplier Quotation"
                      name="quotationNumber"
                      value={quotationNumber}
                      placeholder={
                        sourceOptionsLoading
                          ? "Loading quotations..."
                          : "Select quotation"
                      }
                      options={quotationOptions}
                      onChange={handleQuotationChange}
                      disabled={
                        sourceOptionsLoading ||
                        disabled
                      }
                    />
                  )}
                </div>

                <div className="doc-fields-grid">
                  <Input
                    label="Bill Number"
                    name="billNumber"
                    value="Generated after creation"
                    readOnly
                  />

                  <Input
                    label="Supplier Invoice No."
                    name="supplierInvoiceNumber"
                    value={form.supplierInvoiceNumber}
                    onChange={handleFieldChange}
                    maxLength={100}
                    placeholder="Supplier's invoice reference"
                    required
                  />

                  <Input
                    label="Bill Date"
                    name="billDate"
                    type="date"
                    value={form.billDate}
                    onChange={handleFieldChange}
                    required
                  />

                  <Input
                    label="Due Date"
                    name="dueDate"
                    type="date"
                    value={form.dueDate}
                    min={form.billDate}
                    onChange={handleFieldChange}
                    required
                  />

                  <Input
                    label="Payment Terms"
                    name="paymentTerms"
                    value={form.paymentTerms}
                    onChange={handleFieldChange}
                    maxLength={100}
                  />

                  <Select
                    label="Tax Treatment"
                    name="taxMode"
                    value={form.taxMode}
                    options={TAX_OPTIONS}
                    onChange={handleTaxModeChange}
                  />
                </div>

                <label className="doc-check">
                  <input
                    type="checkbox"
                    checked={
                      linkedToReceipt
                        ? false
                        : form.updateStock
                    }
                    disabled={
                      disabled || linkedToReceipt
                    }
                    onChange={(event) => {
                      if (disabled || linkedToReceipt) {
                        return;
                      }

                      setForm((previous) => ({
                        ...previous,
                        updateStock: event.target.checked,
                      }));

                      setErrors([]);
                    }}
                  />

                  <span>
                    Receive inventory-tracked goods when
                    creating this bill

                    <small>
                      Select only when goods have actually
                      been received and stock has not already
                      been recorded through a Goods Receipt.
                    </small>
                  </span>
                </label>
              </div>
            </section>

            <section className="doc-items">
              {!disabled && !linkedToReceipt && (
                <div className="bcx-inline-scanbar">
                  <div className="bcx-inline-scanform" role="search">
                    <Barcode size={18} color="#4f46e5" />
                    <input
                      type="text"
                      value={scanQuery}
                      disabled={disabled || items.length >= 200}
                      placeholder="Scan barcode, SKU, or qty*barcode (e.g. 2*890123...) & press Enter"
                      onChange={(e) => setScanQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const q = scanQuery.trim();
                          if (q) {
                            setScanQuery("");
                            quickScanEngine(q, "manual");
                          }
                        }
                      }}
                    />
                  </div>
                  <div className="bcx-inline-scan-actions">
                    <button
                      type="button"
                      className="bcx-inline-scan-btn is-primary"
                      disabled={disabled || items.length >= 200}
                      onClick={() => setScanOpen(true)}
                    >
                      <ScanBarcode size={15} />
                      <span>Camera Scan</span>
                    </button>
                    <button
                      type="button"
                      className="bcx-inline-scan-btn"
                      disabled={disabled || items.length >= 200}
                      onClick={() => setShowMobileScan(true)}
                    >
                      <Smartphone size={15} />
                      <span>Scan from Mobile</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="doc-table-wrap">
                <table className="doc-table">
                  <thead>
                    <tr>
                      <th>No</th>
                      <th>Items</th>
                      <th>HSN / SAC</th>
                      <th>Qty</th>
                      <th>Price/Item (₹)</th>
                      <th>Discount %</th>
                      <th>GST</th>
                      <th>Amount</th>
                      <th>
                        <span className="doc-sr-only">
                          Remove
                        </span>
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {items.map((item, index) => {
                      const product =
                        productMap.get(item.productId);

                      return (
                        <tr key={item.rowId}>
                          <td
                            data-label="No."
                            className="doc-cell-no"
                          >
                            {index + 1}
                          </td>

                          <td
                            data-label="Item"
                            className="doc-cell-item"
                          >
                            <EntitySearchPicker
                              placeholder="Search product or service..."
                              fetchOptions={
                                fetchProductOptions
                              }
                              getOptionId={
                                getProductOptionId
                              }
                              getOptionLabel={
                                getProductOptionLabel
                              }
                              getOptionSubtitle={
                                getProductOptionSubtitle
                              }
                              selectedIds={
                                item.productId
                                  ? [item.productId]
                                  : []
                              }
                              selectedLabel={
                                item.productName
                                  ? `${item.productName}${
                                      item.productCode
                                        ? ` (${item.productCode})`
                                        : ""
                                    }`
                                  : product?.name || ""
                              }
                              onToggle={(
                                productId,
                                productRecord,
                              ) =>
                                selectProduct(
                                  item.rowId,
                                  productId,
                                  productRecord,
                                )
                              }
                              multiple={false}
                              disabled={
                                disabled ||
                                linkedToReceipt
                              }
                              pageSize={20}
                              debounceMs={350}
                              emptyMessage="No matching products or services found."
                            />

                            {item.productId && (
                              <small className="doc-item-meta">
                                {item.unit ||
                                  product?.unit ||
                                  "—"}
                                {" · "}
                                {item.productType ||
                                  product?.type ||
                                  "—"}

                                {product?.type === "GOODS" &&
                                product.trackInventory
                                  ? " · Stock tracked"
                                  : ""}
                              </small>
                            )}
                          </td>

                          <td
                            data-label="HSN / SAC"
                            className="doc-cell-hsn"
                          >
                            {item.hsnSacCode ||
                              product?.hsnSacCode ||
                              "—"}
                          </td>

                          {[
                            {
                              field: "quantity",
                              label: "Quantity",
                              min: "0.001",
                              max: "1000000",
                              step: "0.001",
                            },
                            {
                              field: "unitRate",
                              label: "Price/Item (₹)",
                              min: "0",
                              max: "1000000000",
                              step: "0.01",
                            },
                            {
                              field: "discountPercent",
                              label: "Discount %",
                              min: "0",
                              max: "100",
                              step: "0.01",
                            },
                          ].map((column) => (
                            <td
                              key={column.field}
                              data-label={column.label}
                            >
                              <Input
                                name={`${column.field}-${item.rowId}`}
                                aria-label={`${column.label} ${
                                  index + 1
                                }`}
                                type="number"
                                inputMode="decimal"
                                min={column.min}
                                max={column.max}
                                step={column.step}
                                value={item[column.field]}
                                disabled={
                                  linkedToReceipt &&
                                  column.field ===
                                    "quantity"
                                }
                                onChange={(event) =>
                                  updateItem(
                                    item.rowId,
                                    column.field,
                                    event.target.value,
                                  )
                                }
                              />
                            </td>
                          ))}

                          <td data-label="GST">
                            <Select
                              name={`gst-${item.rowId}`}
                              aria-label={`GST ${
                                index + 1
                              }`}
                              value={item.gstRate}
                              disabled={
                                form.taxMode === "NONE"
                              }
                              options={GST_RATES.map(
                                (rate) => ({
                                  value: rate,
                                  label: `${rate}%`,
                                }),
                              )}
                              onChange={(event) =>
                                updateItem(
                                  item.rowId,
                                  "gstRate",
                                  Number(
                                    event.target.value,
                                  ),
                                )
                              }
                            />

                            <label className="doc-check doc-check-small">
                              <input
                                type="checkbox"
                                checked={
                                  item.taxCreditEligible
                                }
                                disabled={
                                  disabled ||
                                  form.taxMode === "NONE" ||
                                  !selectedSupplier?.gstNo ||
                                  Number(item.gstRate) === 0
                                }
                                onChange={(event) =>
                                  updateItem(
                                    item.rowId,
                                    "taxCreditEligible",
                                    event.target.checked,
                                  )
                                }
                              />

                              <span>
                                Input credit eligible
                              </span>
                            </label>
                          </td>

                          <td
                            data-label="Amount"
                            className="doc-cell-amount"
                          >
                            {formatPaise(
                              previews[index].total,
                            )}
                          </td>

                          <td
                            data-label="Remove"
                            className="doc-cell-action"
                          >
                            <button
                              type="button"
                              className="doc-remove-button"
                              aria-label={`Remove item ${
                                index + 1
                              }`}
                              disabled={
                                disabled ||
                                items.length <= 1 ||
                                linkedToReceipt
                              }
                              onClick={() =>
                                removeItem(item.rowId)
                              }
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>

                  <tfoot>
                    <tr>
                      <td
                        colSpan={5}
                        className="doc-subtotal-label"
                      >
                        Subtotal
                      </td>

                      <td className="doc-subtotal-value">
                        {formatPaise(totals.discount)}
                      </td>

                      <td className="doc-subtotal-value">
                        {formatPaise(
                          totals.cgst +
                            totals.sgst +
                            totals.igst,
                        )}
                      </td>

                      <td className="doc-subtotal-value">
                        {formatPaise(totals.total)}
                      </td>

                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="doc-add-item-row" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="doc-dashed-line"
                  style={{ flex: 1, minWidth: 160 }}
                  disabled={
                    disabled ||
                    items.length >= 200 ||
                    linkedToReceipt
                  }
                  onClick={addItem}
                >
                  <Plus size={15} />
                  Add Item
                </button>

                <button
                  type="button"
                  className="quick-add-inline-btn"
                  disabled={
                    disabled ||
                    items.length >= 200 ||
                    linkedToReceipt
                  }
                  onClick={() => setQuickProductOpen(true)}
                >
                  <Plus size={14} />
                  <span>+ New Product</span>
                </button>
              </div>
            </section>

            <section className="doc-panel purchase-bill-tds-panel">
              <h2 className="doc-panel-title">
                Tax Deducted at Source (TDS)
              </h2>

              <TdsFields
                supplierLedgerId={
                  selectedSupplier?.ledgerId
                }
                baseAmountPaise={totals.taxable}
                date={form.billDate}
                value={tds}
                onChange={(nextTds) => {
                  if (disabled) return;

                  setTds(nextTds);
                  setErrors([]);
                }}
              />
            </section>

            <section className="doc-bottom">
              <div className="doc-extras">
                <button
                  type="button"
                  className={`doc-extra-row ${
                    showNotes ? "is-open" : ""
                  }`}
                  aria-expanded={showNotes}
                  onClick={() =>
                    setShowNotes(
                      (previous) => !previous,
                    )
                  }
                >
                  <StickyNote size={16} />
                  <span>Add Notes</span>
                  <ChevronDown size={16} />
                </button>

                {showNotes && (
                  <div className="doc-extra-content">
                    <Textarea
                      name="notes"
                      value={form.notes}
                      onChange={handleFieldChange}
                      maxLength={1000}
                      rows={4}
                      placeholder="Supplier instructions or purchase notes..."
                    />
                  </div>
                )}

                <p className="doc-note">
                  Payments are recorded separately through
                  Supplier Payments. Creating this bill
                  does not mark it as paid.
                </p>
              </div>

              <div className="doc-summary">
                {[
                  ["Gross Amount", totals.gross],
                  ["Line Discounts", -totals.discount],
                  ["Taxable Amount", totals.taxable],

                  ...(form.taxMode === "INTRA_STATE"
                    ? [
                        ["CGST", totals.cgst],
                        ["SGST", totals.sgst],
                      ]
                    : []),

                  ...(form.taxMode === "INTER_STATE"
                    ? [["IGST", totals.igst]]
                    : []),
                ].map(([label, amount]) => (
                  <div
                    className="doc-summary-row"
                    key={label}
                  >
                    <span>{label}</span>

                    <strong>
                      {formatPaise(amount)}
                    </strong>
                  </div>
                ))}

                <div className="doc-summary-total">
                  <span>Total Amount:</span>

                  <strong>
                    {formatPaise(totals.total)}
                  </strong>
                </div>

                <p className="doc-note">
                  The server calculates final totals.
                </p>
              </div>
            </section>
          </main>
        </fieldset>

        <div
          className="doc-mobile-bar"
          hidden={keyboardOpen}
        >
          <div className="doc-mobile-total">
            <span>Total</span>

            <strong>
              {formatPaise(totals.total)}
            </strong>
          </div>

          <div className="doc-mobile-actions">
            {actionButtons}
          </div>
        </div>
      </form>

      <SupplierRegistration
        isOpen={quickSupplierOpen}
        onClose={() => setQuickSupplierOpen(false)}
        onSave={(saved) => {
          if (saved?._id) {
            selectSupplier(saved._id, saved);
          }
        }}
      />

      <ProductModal
        isOpen={quickProductOpen}
        onClose={() => setQuickProductOpen(false)}
        onSave={(created) => {
          if (!created?._id) return;
          setProductCache((previous) => ({
            ...previous,
            [String(created._id)]: created,
          }));
          const emptyRow = items.find((item) => !item.productId);
          if (emptyRow) {
            selectProduct(emptyRow.rowId, created._id, created);
            } else if (items.length < 200) {
            const added = newItem();
            setItems((previous) => [
              ...previous,
              {
                ...added,
                productId: String(created._id),
                productName: created.name || "",
                productCode: created.productCode || "",
                productType: created.type || "",
                unit: created.unit || "",
                hsnSacCode: created.hsnSacCode || "",
                unitRate: String(created.purchasePrice ?? 0),
                gstRate:
                  form.taxMode === "NONE" ? 0 : (created.gstRate ?? 0),
                taxCreditEligible: false,
              },
            ]);
            setErrors([]);
          }
        }}
      />

      <ScanBarcodeModal
        open={scanOpen}
        allowContinuous
        defaultContinuous
        onClose={() => setScanOpen(false)}
        onFound={(hit) => {
          if (!hit?.continuous) setScanOpen(false);
          handleBarcodeFound(hit);
        }}
        onUnknown={({ barcode, multiplier }) => {
          setScanOpen(false);
          setUnknownBarcodeModal({
            open: true,
            barcode: barcode || "",
            quantity: Number(multiplier) || 1,
          });
        }}
      />

      {showMobileScan && (
        <div
          className="pos-mobile-scan-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) endScanSession();
          }}
        >
          <div className="pos-mobile-scan-panel">
            <div className="pos-mobile-scan-header">
              <h3 className="pos-mobile-scan-title">
                <Smartphone size={18} />
                Scan from Mobile
              </h3>
              <button
                type="button"
                className="pos-mobile-scan-close"
                onClick={endScanSession}
              >
                <X size={18} />
              </button>
            </div>
            <p className="pos-mobile-scan-hint">
              Scan the QR with the mobile app to add items directly to this Purchase Bill.
            </p>
            <ScanSessionPanel
              key={mobileScanKey}
              documentType="PURCHASE"
              onItemsChange={applyScanLines}
              onEnd={endScanSession}
            />
          </div>
        </div>
      )}

      {unknownBarcodeModal.open && (
        <UnknownBarcodeModal
          barcode={unknownBarcodeModal.barcode}
          quantity={unknownBarcodeModal.quantity}
          allProducts={Object.values(productCache)}
          onClose={() =>
            setUnknownBarcodeModal({ open: false, barcode: "", quantity: 1 })
          }
          onResolved={(product, addedQty) => {
            handleBarcodeFound({
              product,
              quantity: addedQty || unknownBarcodeModal.quantity,
            });
            setUnknownBarcodeModal({ open: false, barcode: "", quantity: 1 });
          }}
        />
      )}
    </div>
  );
}

export default PurchaseBillCreate1;