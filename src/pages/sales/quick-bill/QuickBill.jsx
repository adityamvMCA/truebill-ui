import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { QRCodeSVG } from "qrcode.react";
import {
  Barcode,
  Camera,
  Smartphone,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Printer,
  PauseCircle,
  PlayCircle,
  User,
  UserPlus,
  Phone,
  X,
  CheckCircle2,
  RotateCcw,
  LayoutGrid,
  List,
  Sparkles,
  CreditCard,
  Banknote,
  QrCode,
  Calendar,
  Clock,
  ArrowRight,
  Zap,
  ExternalLink,
  Split,
  Wallet,
  Warehouse as WarehouseIcon,
} from "lucide-react";

import productApi from "../../../services/modules/productApi";
import customerApi from "../../../services/modules/customer.api";
import customerReceiptApi from "../../../services/modules/customerReceiptApi";
import salesInvoiceApi from "../../../services/modules/salesInvoiceApi";
import warehouseApi from "../../../services/modules/warehouseApi";
import barcodeApi from "../../../services/modules/barcodeApi";
import productCategoryApi from "../../../services/modules/productCategoryApi";
import { priceListApi } from "../../../services/modules/enterpriseApi";
import routes from "../../../config/routes";
import ScanBarcodeModal from "../../barcode/ScanBarcodeModal";
import ScanSessionPanel from "../../barcode/ScanSessionPanel";
import useKeyboardWedge from "../../barcode/useKeyboardWedge";
import { lookupLocal, cacheServerHit } from "../../barcode/barcodeCatalog";
import UnknownBarcodeModal from "../pos/UnknownBarcodeModal";
import { PrintInvoiceButton } from "../../../invoice-templates/TemplateManager";
import ShareInvoiceButton from "../invoices/ShareInvoice";
import { SALES_PATHS, formatPaise, getErrors } from "../invoices/salesInvoiceUtils";
import "../pos/PosBilling.css";
import "./QuickBill.css";

const VALID_GST_RATES = new Set([0, 3, 5, 12, 18, 28]);

const playBeep = (freq = 880, duration = 0.08, type = "sine") => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // non-critical
  }
};

const fmtCurrency = (val) => {
  const num = Number(val) || 0;
  return (
    "₹" +
    num.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
};

const roundTo = (value, decimals = 2) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  const factor = 10 ** decimals;
  return Math.round(num * factor) / factor;
};

const getTodayDate = () => {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
};

const normalizeDigits = (val) => String(val ?? "").replace(/\D/g, "");

const makeRequestUuid = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

const computeLineTotals = (item, taxMode) => {
  const qty = Number(item.quantity) || 0;
  const rate = Number(item.unitRate) || 0;
  const disc = Math.min(100, Math.max(0, Number(item.discountPercent) || 0));
  const gst = taxMode === "NONE" ? 0 : Number(item.gstRate) || 0;
  const taxable = rate * (1 - disc / 100) * qty;
  const tax = taxable * (gst / 100);
  return {
    taxable,
    tax,
    lineTotal: taxable + tax,
  };
};

export default function QuickBill() {
  const navigate = useNavigate();

  const tenant = useMemo(() => {
    try {
      const sessionTenant = JSON.parse(sessionStorage.getItem("selectedTenant") || "null");
      if (sessionTenant && typeof sessionTenant === "object") return sessionTenant;
      return JSON.parse(localStorage.getItem("tenant") || "{}");
    } catch {
      return {};
    }
  }, []);

  // Catalog state
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [viewMode, setViewMode] = useState("grid");
  const [scanQuery, setScanQuery] = useState("");
  const [lastScannedId, setLastScannedId] = useState(null);

  // Scanners
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [showMobileScan, setShowMobileScan] = useState(false);
  const [mobileScanKey, setMobileScanKey] = useState(0);
  const [unknownBarcodeModal, setUnknownBarcodeModal] = useState({
    open: false,
    barcode: "",
    quantity: 1,
  });
  const scannerInputRef = useRef(null);
  const mobileInputRef = useRef(null);
  const appliedScanQuantitiesRef = useRef(new Map());

  // Cart & billing config
  const [cartItems, setCartItems] = useState([]);
  const [taxMode, setTaxMode] = useState("INTRA_STATE"); // INTRA_STATE | INTER_STATE | NONE
  const [updateStock, setUpdateStock] = useState(true);

  // Outside / Walk-in vs Existing Customer
  const [customers, setCustomers] = useState([]);
  const [customerMode, setCustomerMode] = useState("WALKIN"); // 'WALKIN' | 'SAVED'
  const [walkInPhone, setWalkInPhone] = useState("");
  const [walkInName, setWalkInName] = useState("");
  const [saveAsCustomer, setSaveAsCustomer] = useState(true);
  const [matchedCustomer, setMatchedCustomer] = useState(null);
  const [selectedSavedCustomer, setSelectedSavedCustomer] = useState(null);
  const [savedCustomerSearch, setSavedCustomerSearch] = useState("");
  const [isSavedDropdownOpen, setIsSavedDropdownOpen] = useState(false);
  const [priceListRules, setPriceListRules] = useState(null);

  // Payment & receipt ledgers
  const [paymentMode, setPaymentMode] = useState("CASH"); // CASH | UPI | CARD | CREDIT | SPLIT
  const [receiptLedgers, setReceiptLedgers] = useState([]);
  const [receiptLedgerId, setReceiptLedgerId] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [cashTendered, setCashTendered] = useState("");
  const [splitPayments, setSplitPayments] = useState([
    { paymentMode: "CASH", receiptLedgerId: "", amount: "", referenceNumber: "" },
    { paymentMode: "UPI", receiptLedgerId: "", amount: "", referenceNumber: "" },
  ]);

  // Warehouses, Bill-level discount, & Counter Shift
  const [warehouses, setWarehouses] = useState([]);
  const [warehouseId, setWarehouseId] = useState("");
  const [billDiscountPercent, setBillDiscountPercent] = useState("");
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [shiftData, setShiftData] = useState({ activeShift: null, liveSummary: null, todaySummary: null });
  const [shiftHistory, setShiftHistory] = useState([]);
  const [shiftLoading, setShiftLoading] = useState(false);
  const [openingCashInput, setOpeningCashInput] = useState("0");
  const [closingCashInput, setClosingCashInput] = useState("");
  const [shiftNotes, setShiftNotes] = useState("");

  // Held bills
  const [heldBills, setHeldBills] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("tb_quick_held_bills") || "[]");
    } catch {
      return [];
    }
  });
  const [showHeldModal, setShowHeldModal] = useState(false);

  // Completed quick bill
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [savedResult, setSavedResult] = useState(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);

  const loadInitialData = useCallback(async () => {
    const extractProducts = (data) => {
      if (Array.isArray(data)) return data;
      if (Array.isArray(data?.data)) return data.data;
      if (Array.isArray(data?.products)) return data.products;
      return [];
    };

    const fetchAllActiveProducts = async () => {
      const firstRes = await productApi.getAll({
        page: 1,
        limit: 100,
        status: "ACTIVE",
      });
      const firstData = firstRes?.data;
      const items = [...extractProducts(firstData)];
      const totalPages = Math.max(1, Number(firstData?.pagination?.totalPages) || 1);

      if (totalPages > 1) {
        const rest = [];
        for (let page = 2; page <= totalPages; page += 1) {
          rest.push(productApi.getAll({ page, limit: 100, status: "ACTIVE" }));
        }
        const results = await Promise.allSettled(rest);
        results.forEach((res) => {
          if (res.status === "fulfilled" && res.value?.data) {
            items.push(...extractProducts(res.value.data));
          }
        });
      }

      const unique = new Map();
      items.forEach((item) => {
        const id = String(item?._id || item?.id || "");
        if (id && !unique.has(id)) unique.set(id, item);
      });
      return Array.from(unique.values());
    };

    try {
      setLoadingProducts(true);
      const [prodRes, custRes, ledgerRes, whRes] = await Promise.allSettled([
        fetchAllActiveProducts(),
        customerApi.getAll({ limit: 100, status: "Active" }),
        customerReceiptApi.getReceiptLedgers(),
        warehouseApi.getAll({ status: "ACTIVE", limit: 100 }),
        productCategoryApi.getAll(),
      ]);

      if (prodRes.status === "fulfilled") {
        setProducts(prodRes.value);
      } else {
        toast.error(prodRes.reason?.response?.data?.message || "Failed to load products");
      }

      if (custRes.status === "fulfilled" && custRes.value?.data) {
        const d = custRes.value.data;
        const list = Array.isArray(d) ? d : Array.isArray(d.data) ? d.data : Array.isArray(d.customers) ? d.customers : [];
        setCustomers(list);
      }

      if (ledgerRes.status === "fulfilled" && ledgerRes.value?.data) {
        const rows = Array.isArray(ledgerRes.value.data?.data) ? ledgerRes.value.data.data : [];
        setReceiptLedgers(rows);
      }

      if (whRes.status === "fulfilled" && whRes.value?.data) {
        const wRows = Array.isArray(whRes.value.data?.data) ? whRes.value.data.data : [];
        setWarehouses(wRows);
      }
    } catch (err) {
      console.error("QuickBill init failed:", err);
      toast.error("Failed to load quick billing data");
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    try {
      localStorage.setItem("tb_quick_held_bills", JSON.stringify(heldBills));
    } catch {
      // ignore storage quota errors
    }
  }, [heldBills]);

  useEffect(() => {
    scannerInputRef.current?.focus();
  }, []);

  // Auto-select matching Cash/Bank ledger whenever paymentMode or ledgers change
  const eligibleLedgers = useMemo(() => {
    if (paymentMode === "CREDIT") return [];
    const expectedType = paymentMode === "CASH" ? "CASH" : "BANK";
    return receiptLedgers.filter((l) => l.type === expectedType);
  }, [receiptLedgers, paymentMode]);

  useEffect(() => {
    if (paymentMode === "CREDIT") {
      setReceiptLedgerId("");
      return;
    }
    if (!eligibleLedgers.some((l) => String(l._id) === String(receiptLedgerId))) {
      setReceiptLedgerId(eligibleLedgers[0]?._id ? String(eligibleLedgers[0]._id) : "");
    }
  }, [eligibleLedgers, paymentMode, receiptLedgerId]);

  // Phone lookup for DMart-style repeat customer recognition
  useEffect(() => {
    if (customerMode !== "WALKIN") return undefined;

    const clean = walkInPhone.trim();
    const digits = normalizeDigits(clean);

    if (digits.length < 7) {
      setMatchedCustomer(null);
      return undefined;
    }

    const findMatch = (list) =>
      list.find((c) => {
        const p = normalizeDigits(c.phone);
        const alt = normalizeDigits(c.alternatePhone);
        if (digits.length >= 10) {
          const tail = digits.slice(-10);
          return p.endsWith(tail) || alt.endsWith(tail);
        }
        return p === digits || alt === digits;
      }) || null;

    const localMatch = findMatch(customers);
    if (localMatch) {
      setMatchedCustomer(localMatch);
      setWalkInName((prev) => (prev.trim() ? prev : localMatch.customerName || ""));
      return undefined;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await customerApi.getAll({
          search: digits.slice(-10),
          limit: 10,
          status: "Active",
        });
        const d = res?.data;
        const rows = Array.isArray(d?.data) ? d.data : Array.isArray(d) ? d : [];
        const remoteMatch = findMatch(rows);
        setMatchedCustomer(remoteMatch);
        if (remoteMatch) {
          setWalkInName((prev) => (prev.trim() ? prev : remoteMatch.customerName || ""));
        }
      } catch {
        // non-blocking lookup
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [walkInPhone, customers, customerMode]);

  useEffect(() => {
    const activeCust = customerMode === "SAVED" ? selectedSavedCustomer : matchedCustomer;
    if (!activeCust?._id) {
      setPriceListRules(null);
      return;
    }
    priceListApi
      .resolve({ customerId: activeCust._id })
      .then((res) => setPriceListRules(res?.data?.data || null))
      .catch(() => setPriceListRules(null));
  }, [customerMode, selectedSavedCustomer, matchedCustomer]);

  const addToCart = useCallback(
    (product, qtyToAdd = 1) => {
      if (!product) return;
      const count = Number(qtyToAdd) > 0 ? Number(qtyToAdd) : 1;
      const pId = String(product._id || product.id);

      setLastScannedId(pId);
      setTimeout(() => setLastScannedId((cur) => (cur === pId ? null : cur)), 1200);

      setCartItems((prev) => {
        const idx = prev.findIndex((item) => item.productId === pId);
        if (idx > -1) {
          const updated = [...prev];
          const curr = updated[idx];
          const nextQty = roundTo((Number(curr.quantity) || 0) + count, 3);
          const nextItem = { ...curr, quantity: nextQty };
          updated[idx] = { ...nextItem, ...computeLineTotals(nextItem, taxMode) };
          playBeep(920, 0.07);
          return updated;
        }

        const baseRate = Number(product.salePrice) || Number(product.price) || 0;
        let unitRate = baseRate;
        let tierDiscount = 0;
        if (priceListRules?.found) {
          const itemRule = priceListRules.itemsByProductId?.[pId];
          if (itemRule?.customRate !== null && itemRule?.customRate !== undefined) {
            unitRate = Number(itemRule.customRate);
          } else {
            const markup = Number(priceListRules.markupPercent || 0);
            unitRate = Math.round(baseRate * (1 + markup / 100) * 100) / 100;
          }
          tierDiscount = Number(itemRule?.discountPercent ?? priceListRules.defaultDiscountPercent ?? 0);
        }
        const gstRate = VALID_GST_RATES.has(Number(product.gstRate))
          ? Number(product.gstRate)
          : 0;
        const fresh = {
          product,
          productId: pId,
          name: product.name,
          productCode: product.productCode || product.sku || "",
          hsnSacCode: product.hsnSacCode || "",
          unit: product.unit || "Pcs",
          unitRate,
          quantity: count,
          discountPercent: tierDiscount,
          gstRate,
        };
        playBeep(920, 0.07);
        return [...prev, { ...fresh, ...computeLineTotals(fresh, taxMode) }];
      });
    },
    [taxMode, priceListRules]
  );

  // Recalculate cart display totals if taxMode changes
  useEffect(() => {
    setCartItems((prev) =>
      prev.map((item) => ({ ...item, ...computeLineTotals(item, taxMode) }))
    );
  }, [taxMode]);

  const applyScanLines = useCallback(
    (lines) => {
      if (!Array.isArray(lines)) return;
      lines.forEach((line) => {
        if (!line.productId) return;
        const lineKey = String(line.itemId || line.productId);
        const totalQty = Math.max(1, Math.round(Number(line.quantity) || 1));
        const applied = appliedScanQuantitiesRef.current.get(lineKey) || 0;
        const delta = totalQty - applied;
        if (delta <= 0) return;
        appliedScanQuantitiesRef.current.set(lineKey, totalQty);
        addToCart(
          {
            _id: line.productId,
            name: line.name || line.barcode,
            productCode: line.productCode || "",
            salePrice: line.salePrice || 0,
            gstRate: line.gstRate || 0,
            unit: line.unit || "Pcs",
          },
          delta
        );
      });
    },
    [addToCart]
  );

  const endScanSession = useCallback(() => {
    appliedScanQuantitiesRef.current.clear();
    setShowMobileScan(false);
    setMobileScanKey((k) => k + 1);
  }, []);

  const resolveAndAddBarcode = useCallback(
    async (rawCode, forcedQty = null) => {
      if (!rawCode) return false;
      let code = String(rawCode).trim();
      if (!code) return false;

      let qty = forcedQty;
      const multMatch = code.match(/^(\d+(?:\.\d+)?)\s*[*xX]\s*(.+)$/);
      if (multMatch) {
        qty = Number(multMatch[1]) || 1;
        code = multMatch[2].trim();
      }
      if (!qty || qty <= 0) qty = 1;

      const localExact = products.find(
        (p) =>
          (p.barcode && String(p.barcode).trim().toUpperCase() === code.toUpperCase()) ||
          (p.productCode && String(p.productCode).trim().toUpperCase() === code.toUpperCase()) ||
          (p.sku && String(p.sku).trim().toUpperCase() === code.toUpperCase()) ||
          (p.name && p.name.trim().toLowerCase() === code.toLowerCase())
      );

      if (localExact) {
        addToCart(localExact, qty);
        toast.success(`Added: ${localExact.name} (+${qty})`);
        return true;
      }

      try {
        const localHit = await lookupLocal(code);
        if (localHit?.product) {
          const finalQty = qty * (Number(localHit.packaging?.conversionQuantity) || 1);
          addToCart(localHit.product, finalQty);
          toast.success(`Scanned: ${localHit.product.name} (+${finalQty})`);
          return true;
        }
      } catch {
        // continue
      }

      try {
        const res = await barcodeApi.lookup(code);
        const hit = res?.data?.data || res?.data;
        if (hit?.product) {
          try {
            await cacheServerHit(code, hit);
          } catch {}
          const finalQty = qty * (Number(hit.mapping?.conversionQuantity) || 1);
          addToCart(hit.product, finalQty);
          toast.success(`Scanned: ${hit.product.name} (+${finalQty})`);
          return true;
        }
      } catch {
        // continue
      }

      const partialMatch = products.find(
        (p) =>
          p.name?.toLowerCase().includes(code.toLowerCase()) ||
          p.productCode?.toLowerCase().includes(code.toLowerCase()) ||
          p.barcode?.toLowerCase().includes(code.toLowerCase())
      );

      if (partialMatch) {
        addToCart(partialMatch, qty);
        toast.success(`Added: ${partialMatch.name} (+${qty})`);
        return true;
      }

      playBeep(320, 0.14, "triangle");
      setUnknownBarcodeModal({ open: true, barcode: code, quantity: qty });
      return false;
    },
    [products, addToCart]
  );

  useKeyboardWedge(
    (scannedCode) => {
      if (
        showReceiptModal ||
        showHeldModal ||
        cameraModalOpen ||
        unknownBarcodeModal.open
      ) {
        return;
      }
      let codeToResolve = scannedCode;
      if (scanQuery.trim().endsWith("*")) {
        codeToResolve = scanQuery.trim() + scannedCode;
      }
      setScanQuery("");
      resolveAndAddBarcode(codeToResolve);
    },
    { enabled: true }
  );

  const handleScannerSubmit = async (e) => {
    e.preventDefault();
    const query = scanQuery.trim();
    if (!query) return;
    setScanQuery("");
    await resolveAndAddBarcode(query);
  };

  const updateCartField = (index, patch) => {
    setCartItems((prev) => {
      const updated = [...prev];
      const curr = updated[index];
      if (!curr) return prev;
      const merged = { ...curr, ...patch };
      updated[index] = { ...merged, ...computeLineTotals(merged, taxMode) };
      return updated;
    });
  };

  const updateItemQty = (index, nextQty) => {
    if (nextQty <= 0) {
      setCartItems((prev) => prev.filter((_, i) => i !== index));
      return;
    }
    updateCartField(index, { quantity: roundTo(nextQty, 3) });
  };

  const totals = useMemo(() => {
    let subtotal = 0;
    let totalTax = 0;
    let totalQty = 0;

    cartItems.forEach((item) => {
      const qty = Number(item.quantity) || 0;
      const { taxable, tax } = computeLineTotals(item, taxMode);
      subtotal += taxable;
      totalTax += tax;
      totalQty += qty;
    });

    const grandTotal = roundTo(subtotal + totalTax, 2);
    return {
      totalQty: roundTo(totalQty, 3),
      subtotal: roundTo(subtotal, 2),
      totalTax: roundTo(totalTax, 2),
      grandTotal,
    };
  }, [cartItems, taxMode]);

  const changeToReturn = useMemo(() => {
    if (paymentMode !== "CASH" || !cashTendered) return 0;
    return Math.max(0, roundTo(Number(cashTendered) - totals.grandTotal, 2));
  }, [paymentMode, cashTendered, totals.grandTotal]);

  const filteredProducts = useMemo(() => {
    const q = scanQuery.trim().replace(/^\d+(?:\.\d+)?\s*[*xX]\s*/, "").toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== "ALL" && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name?.toLowerCase().includes(q) ||
        p.productCode?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.barcode?.toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, scanQuery]);

  const categoryChips = useMemo(() => {
    const set = new Set();
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ["ALL", ...Array.from(set)];
  }, [products]);

  const filteredSavedCustomers = useMemo(() => {
    const q = savedCustomerSearch.trim().toLowerCase();
    if (!q) return customers.slice(0, 30);
    return customers.filter(
      (c) =>
        c.customerName?.toLowerCase().includes(q) ||
        c.phone?.toLowerCase().includes(q) ||
        c.customerCode?.toLowerCase().includes(q)
    );
  }, [customers, savedCustomerSearch]);

  const handleHoldBill = () => {
    if (cartItems.length === 0) {
      toast.error("Cart is empty");
      return;
    }
    const held = {
      id: "QH-" + Date.now(),
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      customerMode,
      walkInPhone,
      walkInName,
      matchedCustomer,
      selectedSavedCustomer,
      items: cartItems,
      taxMode,
      paymentMode,
      grandTotal: totals.grandTotal,
      itemCount: cartItems.length,
    };
    setHeldBills((prev) => [held, ...prev]);
    setCartItems([]);
    setCashTendered("");
    setReferenceNumber("");
    toast.success(`Held bill for ${walkInName || selectedSavedCustomer?.customerName || "Walk-in"}`);
  };

  const handleRecallBill = (held) => {
    setCartItems(held.items || []);
    setCustomerMode(held.customerMode || "WALKIN");
    setWalkInPhone(held.walkInPhone || "");
    setWalkInName(held.walkInName || "");
    setMatchedCustomer(held.matchedCustomer || null);
    setSelectedSavedCustomer(held.selectedSavedCustomer || null);
    if (held.taxMode) setTaxMode(held.taxMode);
    if (held.paymentMode) setPaymentMode(held.paymentMode);
    setHeldBills((prev) => prev.filter((b) => b.id !== held.id));
    setShowHeldModal(false);
    toast.success("Held bill restored");
  };

  const resetForNextCustomer = () => {
    setCartItems([]);
    setWalkInPhone("");
    setWalkInName("");
    setMatchedCustomer(null);
    setSelectedSavedCustomer(null);
    setCustomerMode("WALKIN");
    setSaveAsCustomer(true);
    setCashTendered("");
    setReferenceNumber("");
    setBillDiscountPercent("");
    setSplitPayments([
      { paymentMode: "CASH", receiptLedgerId: "", amount: "", referenceNumber: "" },
      { paymentMode: "UPI", receiptLedgerId: "", amount: "", referenceNumber: "" },
    ]);
    setSavedResult(null);
    setShowReceiptModal(false);
    scannerInputRef.current?.focus();
  };

  const handleCreateQuickBill = async () => {
    if (isSubmitting) return;
    if (cartItems.length === 0) {
      toast.error("Add at least one item to create a bill");
      scannerInputRef.current?.focus();
      return;
    }

    const validItems = cartItems.filter((it) => (Number(it.quantity) || 0) > 0);
    if (validItems.length === 0) {
      toast.error("Enter valid item quantities");
      return;
    }

    const cleanPhone = walkInPhone.trim();
    const cleanName = walkInName.trim();

    if (customerMode === "WALKIN" && cleanPhone) {
      const digits = normalizeDigits(cleanPhone);
      if (digits.length < 7 || !/^[0-9+\-() ]{7,20}$/.test(cleanPhone)) {
        toast.error("Enter a valid mobile number (at least 7 digits)");
        mobileInputRef.current?.focus();
        return;
      }
    }

    if (customerMode === "SAVED" && !selectedSavedCustomer?._id) {
      toast.error("Please select a saved customer or switch to Walk-in");
      return;
    }

    const validSplitLegs =
      paymentMode === "SPLIT"
        ? splitPayments
            .map((leg) => ({
              paymentMode: leg.paymentMode,
              receiptLedgerId: leg.receiptLedgerId || undefined,
              amount: roundTo(Number(leg.amount) || 0, 2),
              ...(leg.referenceNumber?.trim() ? { referenceNumber: leg.referenceNumber.trim() } : {}),
            }))
            .filter((leg) => leg.amount > 0)
        : [];

    if (paymentMode === "SPLIT" && validSplitLegs.length === 0) {
      toast.error("Enter at least one payment amount in Split mode");
      return;
    }

    const splitSum = validSplitLegs.reduce((s, l) => s + l.amount, 0);
    if (paymentMode === "SPLIT" && splitSum > totals.grandTotal + 0.01) {
      toast.error(`Split payment total (${fmtCurrency(splitSum)}) exceeds bill total`);
      return;
    }

    const today = getTodayDate();
    const payload = {
      ...(customerMode === "SAVED"
        ? { customerId: selectedSavedCustomer._id }
        : matchedCustomer?._id
          ? {
              customerId: matchedCustomer._id,
              customerName: cleanName || matchedCustomer.customerName,
              customerPhone: cleanPhone || matchedCustomer.phone || null,
            }
          : {
              customerName: cleanName || "Walk-in Customer",
              ...(cleanPhone ? { customerPhone: cleanPhone } : {}),
              saveAsCustomer: Boolean(cleanPhone) && saveAsCustomer,
            }),
      invoiceDate: today,
      dueDate: today,
      paymentTerms: "Due on Receipt",
      taxMode,
      updateStock,
      ...(warehouseId ? { warehouseId } : {}),
      paymentMode,
      ...(paymentMode === "SPLIT"
        ? { payments: validSplitLegs }
        : {
            ...(receiptLedgerId && paymentMode !== "CREDIT" ? { receiptLedgerId } : {}),
            ...(referenceNumber.trim() ? { referenceNumber: referenceNumber.trim() } : {}),
          }),
      requestId: makeRequestUuid(),
      items: validItems.map((it) => ({
        productId: it.productId,
        quantity: roundTo(Math.max(0.001, Number(it.quantity) || 1), 3),
        unitRate: roundTo(Math.max(0, Number(it.unitRate) || 0), 2),
        discountPercent: roundTo(
          Math.min(100, Math.max(0, Number(it.discountPercent) || 0)),
          2
        ),
        gstRate: VALID_GST_RATES.has(Number(it.gstRate)) ? Number(it.gstRate) : 0,
      })),
    };

    try {
      setIsSubmitting(true);
      const res = await salesInvoiceApi.quickBill(payload);
      const data = res?.data || {};
      const invoice = data.invoice;

      if (!invoice?._id) {
        throw new Error(data.message || "Unexpected quick bill response");
      }

      playBeep(960, 0.08);
      toast.success(`Sales Invoice ${invoice.invoiceNumber} created!`);
      if (data.receiptWarning) {
        toast(data.receiptWarning, { icon: "⚠️" });
      }

      if (data.customer?._id && data.customerCreated) {
        setCustomers((prev) =>
          prev.some((c) => String(c._id) === String(data.customer._id))
            ? prev
            : [data.customer, ...prev]
        );
      }

      if (updateStock) {
        const deductedById = new Map(
          validItems.map((it) => [String(it.productId), Number(it.quantity) || 0])
        );
        setProducts((prev) =>
          prev.map((p) => {
            const pId = String(p._id || p.id);
            const used = deductedById.get(pId);
            if (!used || p.trackInventory === false) return p;
            return {
              ...p,
              currentStock: roundTo((Number(p.currentStock) || 0) - used, 3),
            };
          })
        );
      }

      setSavedResult({
        invoice,
        customer: data.customer || null,
        receipt: data.receipt || null,
        receiptWarning: data.receiptWarning || null,
        cashTendered: cashTendered ? Number(cashTendered) : (invoice.totalAmountPaise || 0) / 100,
        changeToReturn,
      });
      setShowReceiptModal(true);
    } catch (err) {
      playBeep(320, 0.14, "triangle");
      const errs = getErrors(err);
      const msg =
        (Array.isArray(errs) && errs.length ? errs.join(", ") : null) ||
        err?.response?.data?.message ||
        err?.message ||
        "Failed to create quick bill";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "F1") {
        e.preventDefault();
        scannerInputRef.current?.focus();
        scannerInputRef.current?.select();
      } else if (e.key === "F9") {
        e.preventDefault();
        setCustomerMode("WALKIN");
        setTimeout(() => mobileInputRef.current?.focus(), 20);
      } else if (e.key === "F4") {
        e.preventDefault();
        handleHoldBill();
      } else if (e.key === "F7") {
        e.preventDefault();
        setPaymentMode((prev) =>
          prev === "CASH"
            ? "UPI"
            : prev === "UPI"
              ? "CARD"
              : prev === "CARD"
                ? "CREDIT"
                : "CASH"
        );
      } else if (e.key === "F8") {
        e.preventDefault();
        setShowHeldModal(true);
      } else if (e.key === "F12" || (e.ctrlKey && e.key === "Enter")) {
        e.preventDefault();
        if (!showReceiptModal && !isSubmitting) {
          handleCreateQuickBill();
        }
      } else if (e.key === "Escape") {
        setShowHeldModal(false);
        setIsSavedDropdownOpen(false);
        setCameraModalOpen(false);
        setUnknownBarcodeModal({ open: false, barcode: "", quantity: 1 });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  const companyName =
    tenant?.businessName || tenant?.companyName || tenant?.name || "TRUEBILL STORE";
  const companyAddress = tenant?.address || tenant?.city || "Retail Counter";
  const companyPhone = tenant?.phone || "";
  const companyGstin = tenant?.gstNo || tenant?.gstin || "";
  const upiId = tenant?.upiId || "merchant@upi";

  return (
    <div className="pos-container qb-container">
      {/* Header */}
      <header className="pos-header-bar qb-header-bar">
        <div className="pos-header-left qb-header-left">
          <div className="qb-title-badge">
            <Zap className="text-primary" size={19} />
            <span>Quick Bill</span>
            <span className="qb-walkin-pill">Walk-in / Counter Sales Invoice</span>
          </div>

          <div className="pos-bill-meta">
            <span className="pos-meta-item">
              <Calendar size={14} />
              <span>
                {new Date().toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            </span>
            <span className="pos-meta-item">
              <Clock size={14} />
              <span>Instant Invoice + Receipt</span>
            </span>
          </div>
        </div>

        <div className="pos-header-right qb-header-right">
          {heldBills.length > 0 && (
            <button
              type="button"
              className="pos-btn-held"
              onClick={() => setShowHeldModal(true)}
            >
              <PauseCircle size={15} />
              <span>Held ({heldBills.length})</span>
              <kbd className="pos-shortcut-hint">F8</kbd>
            </button>
          )}

          <button
            type="button"
            className="pos-btn-icon-subtle"
            onClick={resetForNextCustomer}
            title="Clear current bill"
          >
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>

          <button
            type="button"
            className="pos-btn-icon-subtle"
            onClick={async () => {
              setShowShiftModal(true);
              try {
                setShiftLoading(true);
                const [curRes, listRes] = await Promise.allSettled([
                  salesInvoiceApi.getCurrentShift(),
                  salesInvoiceApi.getShifts({ limit: 5 }),
                ]);
                if (curRes.status === "fulfilled" && curRes.value?.data) {
                  setShiftData(curRes.value.data);
                }
                if (listRes.status === "fulfilled" && listRes.value?.data?.data) {
                  setShiftHistory(listRes.value.data.data);
                }
              } finally {
                setShiftLoading(false);
              }
            }}
            title="Open Counter Shift & Daily Z-Report"
          >
            <Wallet size={14} />
            <span>Shift / Z-Report</span>
          </button>

          <button
            type="button"
            className="pos-btn-icon-subtle"
            onClick={() => navigate(routes.sales?.pos || "/sales/pos")}
          >
            <ShoppingCart size={14} />
            <span>POS Billing</span>
          </button>

          <button
            type="button"
            className="pos-btn-icon-subtle"
            onClick={() => navigate(SALES_PATHS.list)}
          >
            <span>Invoices List</span>
            <ArrowRight size={14} />
          </button>

          <button
            type="button"
            className="pos-btn-mobile-scan"
            onClick={() => setShowMobileScan(true)}
          >
            <Smartphone size={15} />
            <span>Scan from Mobile</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="pos-body-split qb-body-split">
        {/* LEFT: Barcode & Product Catalog */}
        <section className="pos-catalog-panel qb-catalog-panel">
          <div className="pos-search-section">
            <div className="qb-scanner-row" style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <form
                onSubmit={handleScannerSubmit}
                className="pos-scanner-box"
                style={{ flex: 1 }}
              >
                <Barcode className="pos-scanner-icon" size={22} />
                <input
                  ref={scannerInputRef}
                  type="text"
                  className="pos-scanner-input"
                  placeholder="Scan barcode or search item name / code & press Enter..."
                  value={scanQuery}
                  onChange={(e) => setScanQuery(e.target.value)}
                />
                <span className="pos-scanner-kbd">F1</span>
              </form>

              <button
                type="button"
                className="pos-btn-icon-subtle qb-camera-btn"
                onClick={() => setCameraModalOpen(true)}
              >
                <Camera size={16} />
                <span>Camera</span>
              </button>
            </div>

            <div className="pos-search-controls">
              <div className="pos-category-scroll">
                {categoryChips.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`pos-cat-chip ${selectedCategory === cat ? "active" : ""}`}
                    onClick={() => setSelectedCategory(cat)}
                  >
                    {cat === "ALL" ? "All Items" : cat}
                  </button>
                ))}
              </div>

              <div className="pos-view-toggles">
                <button
                  type="button"
                  className={`pos-view-btn ${viewMode === "grid" ? "active" : ""}`}
                  onClick={() => setViewMode("grid")}
                  title="Grid View"
                >
                  <LayoutGrid size={15} />
                </button>
                <button
                  type="button"
                  className={`pos-view-btn ${viewMode === "table" ? "active" : ""}`}
                  onClick={() => setViewMode("table")}
                  title="Table View"
                >
                  <List size={15} />
                </button>
              </div>
            </div>
          </div>

          <div className="pos-products-viewport">
            {loadingProducts ? (
              <div className="pos-empty-cart">
                <Sparkles className="animate-spin text-primary" size={28} />
                <p className="pos-empty-cart-text" style={{ marginTop: 8 }}>
                  Loading catalog...
                </p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="pos-empty-cart">
                <ShoppingCart className="pos-empty-cart-icon" size={32} />
                <p className="pos-empty-cart-text">No products match</p>
                <p className="pos-empty-cart-sub">
                  Clear the search box or pick another category
                </p>
              </div>
            ) : viewMode === "grid" ? (
              <div className="pos-products-grid">
                {filteredProducts.map((p) => {
                  const pId = String(p._id || p.id);
                  const inCartItem = cartItems.find((it) => it.productId === pId);
                  const inStock =
                    (p.currentStock ?? 0) > 0 || p.trackInventory === false;

                  return (
                    <div
                      key={pId}
                      className={`pos-product-card ${inCartItem ? "in-cart" : ""}`}
                      onClick={() => addToCart(p)}
                    >
                      {inCartItem && (
                        <span className="pos-prod-badge-cart">
                          {inCartItem.quantity} in cart
                        </span>
                      )}

                      <div className="pos-prod-header">
                        <span className="pos-prod-sku">
                          {p.productCode || p.sku || "PROD"}
                        </span>
                        <div className="pos-prod-name" title={p.name}>
                          {p.name}
                        </div>
                      </div>

                      <div className="pos-prod-footer">
                        <div>
                          <div className="pos-prod-price">
                            {fmtCurrency(p.salePrice || p.price)}
                          </div>
                          <span className="pos-prod-tax">
                            GST {p.gstRate || 0}%
                          </span>
                        </div>

                        <span className={`pos-prod-stock ${inStock ? "in" : "out"}`}>
                          {p.trackInventory === false
                            ? "Service"
                            : inStock
                              ? `${p.currentStock} in stock`
                              : "Out of Stock"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <table className="pos-products-table">
                <thead>
                  <tr>
                    <th>Item & SKU</th>
                    <th>Category</th>
                    <th style={{ textAlign: "right" }}>Rate</th>
                    <th style={{ textAlign: "center" }}>Stock</th>
                    <th style={{ textAlign: "center" }}>Add</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((p) => {
                    const pId = String(p._id || p.id);
                    const inStock =
                      (p.currentStock ?? 0) > 0 || p.trackInventory === false;

                    return (
                      <tr key={pId} onClick={() => addToCart(p)}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{p.name}</div>
                          <div style={{ fontSize: "0.7rem", color: "#64748b" }}>
                            {p.productCode}
                          </div>
                        </td>
                        <td>{p.category || "-"}</td>
                        <td style={{ textAlign: "right", fontWeight: 700 }}>
                          {fmtCurrency(p.salePrice || p.price)}
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <span className={`pos-prod-stock ${inStock ? "in" : "out"}`}>
                            {p.trackInventory === false
                              ? "Service"
                              : (p.currentStock ?? 0)}
                          </span>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <button
                            type="button"
                            className="pos-btn-icon-subtle"
                            style={{ padding: "3px 8px" }}
                            onClick={(e) => {
                              e.stopPropagation();
                              addToCart(p);
                            }}
                          >
                            <Plus size={13} /> Add
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* RIGHT: DMart-style Customer Collection + Cart + Instant Checkout */}
        <section className="pos-cart-panel qb-cart-panel">
          <div className="qb-customer-card">
            <div className="qb-customer-tabs">
              <div className="qb-mode-pills">
                <button
                  type="button"
                  className={`qb-mode-pill ${customerMode === "WALKIN" ? "active" : ""}`}
                  onClick={() => setCustomerMode("WALKIN")}
                >
                  <UserPlus size={13} /> Outside / Walk-in
                </button>
                <button
                  type="button"
                  className={`qb-mode-pill ${customerMode === "SAVED" ? "active" : ""}`}
                  onClick={() => setCustomerMode("SAVED")}
                >
                  <User size={13} /> Saved Customer
                </button>
              </div>
              <span style={{ fontSize: "0.7rem", color: "#64748b" }}>
                Mobile lookup: <kbd className="pos-shortcut-hint">F9</kbd>
              </span>
            </div>

            {customerMode === "WALKIN" ? (
              <>
                <div className="qb-walkin-grid">
                  <label className="qb-input-group">
                    <Phone size={15} />
                    <input
                      ref={mobileInputRef}
                      type="tel"
                      maxLength={20}
                      placeholder="Mobile No. (e.g. 9876543210)"
                      value={walkInPhone}
                      onChange={(e) => setWalkInPhone(e.target.value)}
                    />
                    {walkInPhone && (
                      <button
                        type="button"
                        style={{
                          border: "none",
                          background: "transparent",
                          color: "#94a3b8",
                          cursor: "pointer",
                          padding: 0,
                          display: "flex",
                        }}
                        onClick={() => {
                          setWalkInPhone("");
                          setMatchedCustomer(null);
                        }}
                        title="Clear mobile"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </label>

                  <label className="qb-input-group">
                    <User size={15} />
                    <input
                      type="text"
                      maxLength={200}
                      placeholder="Customer Name (default: Walk-in)"
                      value={walkInName}
                      onChange={(e) => setWalkInName(e.target.value)}
                    />
                  </label>
                </div>

                <div className="qb-customer-meta-row">
                  {matchedCustomer ? (
                    <span className="qb-match-badge found">
                      <CheckCircle2 size={12} />
                      Matched: {matchedCustomer.customerName} ({matchedCustomer.customerCode})
                    </span>
                  ) : normalizeDigits(walkInPhone).length >= 7 ? (
                    <span className="qb-match-badge new">
                      New outside customer
                    </span>
                  ) : (
                    <span className="qb-match-badge anonymous">
                      Walk-in cash sale (name & mobile optional)
                    </span>
                  )}

                  {!matchedCustomer && normalizeDigits(walkInPhone).length >= 7 && (
                    <label className="qb-save-check">
                      <input
                        type="checkbox"
                        checked={saveAsCustomer}
                        onChange={(e) => setSaveAsCustomer(e.target.checked)}
                      />
                      <span>Save to Customers</span>
                    </label>
                  )}
                </div>
              </>
            ) : (
              <div className="pos-cust-picker-wrapper">
                <div
                  className="pos-cust-current"
                  onClick={() => setIsSavedDropdownOpen((v) => !v)}
                >
                  <div className="pos-cust-left">
                    <div className="pos-cust-avatar">
                      <User size={15} />
                    </div>
                    <div className="pos-cust-details">
                      <span className="pos-cust-name">
                        {selectedSavedCustomer?.customerName || "Select Saved Customer"}
                      </span>
                      <span className="pos-cust-phone">
                        {selectedSavedCustomer?.phone ||
                          selectedSavedCustomer?.customerCode ||
                          "Click to choose customer"}
                      </span>
                    </div>
                  </div>
                  <span style={{ fontSize: "0.72rem", color: "#94a3b8" }}>Change ▼</span>
                </div>

                {isSavedDropdownOpen && (
                  <div className="pos-cust-dropdown-menu">
                    <div className="pos-cust-dropdown-search">
                      <input
                        type="text"
                        placeholder="Search by name, mobile, code..."
                        value={savedCustomerSearch}
                        onChange={(e) => setSavedCustomerSearch(e.target.value)}
                        autoFocus
                      />
                    </div>
                    <div className="pos-cust-list-scroll">
                      {filteredSavedCustomers.length === 0 ? (
                        <div style={{ padding: 12, fontSize: "0.8rem", color: "#64748b" }}>
                          No matching customers found
                        </div>
                      ) : (
                        filteredSavedCustomers.map((c) => (
                          <div
                            key={c._id || c.customerCode}
                            className={`pos-cust-option ${
                              selectedSavedCustomer?._id === c._id ? "selected" : ""
                            }`}
                            onClick={() => {
                              setSelectedSavedCustomer(c);
                              setIsSavedDropdownOpen(false);
                            }}
                          >
                            <div>
                              <div style={{ fontWeight: 600 }}>{c.customerName}</div>
                              <div style={{ fontSize: "0.7rem", color: "#64748b" }}>
                                {c.phone || c.customerCode || "-"}
                              </div>
                            </div>
                            {c.gstNo && (
                              <span style={{ fontSize: "0.68rem", color: "#16a34a" }}>
                                GSTIN
                              </span>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Cart Items */}
          <div className="qb-cart-items-viewport">
            {cartItems.length === 0 ? (
              <div className="pos-empty-cart">
                <ShoppingCart className="pos-empty-cart-icon" size={40} />
                <p className="pos-empty-cart-text">No items in Quick Bill</p>
                <p className="pos-empty-cart-sub">
                  Scan barcode or tap any product on the left to add
                </p>
              </div>
            ) : (
              <>
                <div className="qb-cart-head">
                  <span>Item</span>
                  <span style={{ textAlign: "center" }}>Qty</span>
                  <span style={{ textAlign: "right" }}>Rate (₹)</span>
                  <span style={{ textAlign: "center" }}>Disc%</span>
                  <span style={{ textAlign: "right" }}>Total</span>
                  <span />
                </div>

                <div className="qb-cart-list">
                  {cartItems.map((item, idx) => (
                    <div
                      key={item.productId}
                      className={`qb-cart-row ${
                        lastScannedId === item.productId ? "pos-row-scanned" : ""
                      }`}
                    >
                      <div className="qb-cart-cell-item">
                        <div className="qb-cart-item-title" title={item.name}>
                          {item.name}
                        </div>
                        <div className="qb-cart-item-sku">
                          {item.productCode || "ITEM"} •{" "}
                          {taxMode === "NONE" ? "0%" : `${item.gstRate}%`} GST
                        </div>
                      </div>

                      <div className="qb-cart-cell-qty">
                        <span className="qb-mobile-field-label">Qty</span>
                        <div className="qb-qty-counter">
                          <button
                            type="button"
                            className="pos-qty-btn"
                            onClick={() => updateItemQty(idx, (Number(item.quantity) || 1) - 1)}
                          >
                            <Minus size={12} />
                          </button>
                          <input
                            type="number"
                            min="0.001"
                            step="any"
                            className="pos-qty-input"
                            value={item.quantity}
                            onChange={(e) => {
                              const raw = e.target.value;
                              if (raw === "") {
                                updateCartField(idx, { quantity: "" });
                                return;
                              }
                              const num = Number(raw);
                              if (Number.isFinite(num) && num >= 0) {
                                updateCartField(idx, { quantity: num });
                              }
                            }}
                            onBlur={() => {
                              if (!(Number(item.quantity) > 0)) {
                                updateCartField(idx, { quantity: 1 });
                              }
                            }}
                          />
                          <button
                            type="button"
                            className="pos-qty-btn"
                            onClick={() => updateItemQty(idx, (Number(item.quantity) || 0) + 1)}
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                      </div>

                      <div className="qb-cart-cell-rate">
                        <span className="qb-mobile-field-label">Rate (₹)</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className="qb-rate-input"
                          value={item.unitRate}
                          onChange={(e) =>
                            updateCartField(idx, {
                              unitRate: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                        />
                      </div>

                      <div className="qb-cart-cell-disc">
                        <span className="qb-mobile-field-label">Disc %</span>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          className="qb-disc-input"
                          value={item.discountPercent}
                          onChange={(e) =>
                            updateCartField(idx, {
                              discountPercent: Math.min(
                                100,
                                Math.max(0, Number(e.target.value) || 0)
                              ),
                            })
                          }
                        />
                      </div>

                      <div className="qb-cart-cell-total">
                        <span>{fmtCurrency(item.lineTotal)}</span>
                        <button
                          type="button"
                          className="pos-btn-del-item qb-mobile-del-btn"
                          onClick={() =>
                            setCartItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          title="Remove item"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <div className="qb-cart-cell-del">
                        <button
                          type="button"
                          className="pos-btn-del-item"
                          onClick={() =>
                            setCartItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          title="Remove item"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Summary & Checkout */}
          <div className="pos-checkout-section qb-checkout-section">
            <div className="qb-tax-stock-strip">
              <div className="qb-tax-pills">
                {[
                  { id: "INTRA_STATE", label: "CGST + SGST" },
                  { id: "INTER_STATE", label: "IGST" },
                  { id: "NONE", label: "No GST" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`qb-tax-pill ${taxMode === opt.id ? "active" : ""}`}
                    onClick={() => setTaxMode(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                {warehouses.length > 0 && updateStock && (
                  <select
                    className="qb-warehouse-select"
                    value={warehouseId}
                    onChange={(e) => setWarehouseId(e.target.value)}
                    title="Warehouse for stock deduction"
                  >
                    <option value="">Default Warehouse</option>
                    {warehouses.map((w) => (
                      <option key={w._id} value={w._id}>
                        {w.name} ({w.code})
                      </option>
                    ))}
                  </select>
                )}

                <label className="qb-save-check">
                  <input
                    type="checkbox"
                    checked={updateStock}
                    onChange={(e) => setUpdateStock(e.target.checked)}
                  />
                  <span>Deduct Stock</span>
                </label>
              </div>
            </div>

            <div className="pos-summary-table qb-summary-table">
              <div className="pos-summary-row">
                <span>
                  Items: {cartItems.length} (Qty: {totals.totalQty})
                </span>
                <label className="qb-bill-disc-wrap">
                  <span>Bill Disc%:</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    placeholder="0"
                    value={billDiscountPercent}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBillDiscountPercent(val);
                      const pct = Math.min(100, Math.max(0, Number(val) || 0));
                      setCartItems((prev) =>
                        prev.map((item) => {
                          const next = { ...item, discountPercent: pct };
                          return { ...next, ...computeLineTotals(next, taxMode) };
                        })
                      );
                    }}
                  />
                </label>
                <span>Taxable: {fmtCurrency(totals.subtotal)}</span>
              </div>
              <div className="pos-summary-row">
                <span>GST</span>
                <span>+{fmtCurrency(totals.totalTax)}</span>
              </div>
              <div className="pos-summary-row grand-total">
                <span>Bill Total</span>
                <span className="pos-grand-amount">
                  {fmtCurrency(totals.grandTotal)}
                </span>
              </div>
            </div>

            {/* Payment Mode */}
            <div className="pos-payment-mode-tabs qb-payment-mode-tabs">
              <button
                type="button"
                className={`pos-pay-tab ${paymentMode === "CASH" ? "active" : ""}`}
                onClick={() => setPaymentMode("CASH")}
              >
                <Banknote size={15} /> Cash
              </button>
              <button
                type="button"
                className={`pos-pay-tab ${paymentMode === "UPI" ? "active" : ""}`}
                onClick={() => setPaymentMode("UPI")}
              >
                <QrCode size={15} /> UPI
              </button>
              <button
                type="button"
                className={`pos-pay-tab ${paymentMode === "CARD" ? "active" : ""}`}
                onClick={() => setPaymentMode("CARD")}
              >
                <CreditCard size={15} /> Card
              </button>
              <button
                type="button"
                className={`pos-pay-tab ${paymentMode === "SPLIT" ? "active" : ""}`}
                onClick={() => setPaymentMode("SPLIT")}
              >
                <Split size={15} /> Split
              </button>
              <button
                type="button"
                className={`pos-pay-tab ${paymentMode === "CREDIT" ? "active" : ""}`}
                onClick={() => setPaymentMode("CREDIT")}
              >
                <User size={15} /> Credit
              </button>
            </div>

            {paymentMode === "SPLIT" && (
              <div className="qb-split-box">
                {splitPayments.map((leg, i) => {
                  const legLedgers = receiptLedgers.filter(
                    (l) => l.type === (leg.paymentMode === "CASH" ? "CASH" : "BANK")
                  );
                  return (
                    <div key={i} className="qb-split-row">
                      <select
                        value={leg.paymentMode}
                        onChange={(e) => {
                          const mode = e.target.value;
                          setSplitPayments((prev) =>
                            prev.map((row, idx) =>
                              idx === i ? { ...row, paymentMode: mode, receiptLedgerId: "" } : row
                            )
                          );
                        }}
                      >
                        <option value="CASH">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="CARD">Card</option>
                        <option value="BANK_TRANSFER">Bank</option>
                      </select>

                      <select
                        value={leg.receiptLedgerId || legLedgers[0]?._id || ""}
                        onChange={(e) =>
                          setSplitPayments((prev) =>
                            prev.map((row, idx) =>
                              idx === i ? { ...row, receiptLedgerId: e.target.value } : row
                            )
                          )
                        }
                      >
                        {legLedgers.length === 0 ? (
                          <option value="">No {leg.paymentMode === "CASH" ? "Cash" : "Bank"} ledger</option>
                        ) : (
                          legLedgers.map((l) => (
                            <option key={l._id} value={l._id}>
                              {l.name}
                            </option>
                          ))
                        )}
                      </select>

                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Amount ₹"
                        value={leg.amount}
                        onChange={(e) =>
                          setSplitPayments((prev) =>
                            prev.map((row, idx) =>
                              idx === i ? { ...row, amount: e.target.value } : row
                            )
                          )
                        }
                      />

                      <button
                        type="button"
                        className="pos-btn-del-item"
                        disabled={splitPayments.length <= 1}
                        onClick={() =>
                          setSplitPayments((prev) => prev.filter((_, idx) => idx !== i))
                        }
                        title="Remove leg"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}

                <div className="qb-split-footer">
                  <button
                    type="button"
                    className="pos-cash-pill"
                    onClick={() =>
                      setSplitPayments((prev) => [
                        ...prev,
                        { paymentMode: "UPI", receiptLedgerId: "", amount: "", referenceNumber: "" },
                      ])
                    }
                  >
                    + Add Mode
                  </button>
                  <span>
                    Paid:{" "}
                    <strong>
                      {fmtCurrency(
                        splitPayments.reduce((s, l) => s + (Number(l.amount) || 0), 0)
                      )}
                    </strong>{" "}
                    / Balance:{" "}
                    <strong>
                      {fmtCurrency(
                        Math.max(
                          0,
                          totals.grandTotal -
                            splitPayments.reduce((s, l) => s + (Number(l.amount) || 0), 0)
                        )
                      )}
                    </strong>
                  </span>
                </div>
              </div>
            )}

            {paymentMode !== "CREDIT" && paymentMode !== "SPLIT" && (
              <div className="qb-ledger-row">
                {eligibleLedgers.length > 0 ? (
                  <select
                    className="qb-ledger-select"
                    value={receiptLedgerId}
                    onChange={(e) => setReceiptLedgerId(e.target.value)}
                    aria-label="Receipt ledger"
                  >
                    {eligibleLedgers.map((l) => (
                      <option key={l._id} value={l._id}>
                        Receive to: {l.name} ({l.code})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="qb-ledger-warn" style={{ width: "100%" }}>
                    No active {paymentMode === "CASH" ? "Cash" : "Bank"} ledger found — invoice will still post cleanly.
                  </div>
                )}

                {paymentMode !== "CASH" && (
                  <input
                    type="text"
                    className="qb-ref-input"
                    placeholder="Txn / UPI Ref (optional)"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                  />
                )}
              </div>
            )}

            {paymentMode === "CASH" && (
              <div className="pos-cash-tender-box qb-cash-tender-box">
                <div className="pos-fast-cash-pills">
                  <span style={{ fontSize: "0.72rem", color: "#64748b", fontWeight: 600 }}>
                    Cash:
                  </span>
                  <button
                    type="button"
                    className="pos-cash-pill"
                    onClick={() => setCashTendered(String(totals.grandTotal))}
                  >
                    Exact ({fmtCurrency(totals.grandTotal)})
                  </button>
                  {[100, 200, 500, 2000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      className="pos-cash-pill"
                      onClick={() => setCashTendered(String(amt))}
                    >
                      ₹{amt}
                    </button>
                  ))}
                </div>

                <div className="pos-tender-row">
                  <div className="pos-tender-input-wrap">
                    <span>Received: ₹</span>
                    <input
                      type="number"
                      className="pos-tender-input"
                      placeholder="0.00"
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                    />
                  </div>
                  {changeToReturn > 0 && (
                    <div className="pos-change-display">
                      <span>
                        Return Change: <strong>{fmtCurrency(changeToReturn)}</strong>
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="qb-action-buttons">
              <button
                type="button"
                className="pos-btn-park"
                onClick={handleHoldBill}
                disabled={cartItems.length === 0}
              >
                <PauseCircle size={15} /> Hold (F4)
              </button>

              <button
                type="button"
                className="pos-btn-checkout"
                onClick={handleCreateQuickBill}
                disabled={cartItems.length === 0 || isSubmitting}
                title="Create & Post Sales Invoice (F12 / Ctrl+Enter)"
              >
                {isSubmitting ? (
                  <span>Creating Invoice...</span>
                ) : (
                  <>
                    <CheckCircle2 size={18} />
                    <span>Create Sales Invoice & Bill (F12)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Modal: Completed Quick Bill + Thermal Print + GST Invoice + Share */}
      {showReceiptModal && savedResult?.invoice && (
        <div className="pos-modal-overlay" onClick={resetForNextCustomer}>
          <div
            className="pos-modal-card"
            style={{ maxWidth: 460 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pos-modal-header">
              <h3>
                <CheckCircle2 size={18} style={{ color: "#16a34a" }} />
                <span>Sales Invoice {savedResult.invoice.invoiceNumber}</span>
              </h3>
              <button
                type="button"
                className="pos-modal-close"
                onClick={resetForNextCustomer}
              >
                <X size={18} />
              </button>
            </div>

            <div className="qb-result-banner">
              <div className="qb-result-banner-main">
                <strong>{savedResult.invoice.customerName}</strong>
                {savedResult.invoice.customerPhone && (
                  <span>({savedResult.invoice.customerPhone})</span>
                )}
              </div>
              <span
                className={`qb-status-chip ${
                  savedResult.invoice.paymentStatus === "PAID" ? "paid" : "unpaid"
                }`}
              >
                {savedResult.invoice.paymentStatus}
                {savedResult.receipt?.receiptNumber
                  ? ` · ${savedResult.receipt.receiptNumber}`
                  : ""}
              </span>
            </div>

            {savedResult.receiptWarning && (
              <div className="qb-ledger-warn" style={{ margin: "8px 14px 0" }}>
                {savedResult.receiptWarning}
              </div>
            )}

            <div className="pos-receipt-scroll">
              <div className="pos-thermal-paper">
                <div className="pos-thermal-center">
                  <div className="pos-th-name">{companyName}</div>
                  <div style={{ fontSize: "11px", color: "#333" }}>
                    {companyAddress}
                  </div>
                  {companyPhone && <div>Ph: {companyPhone}</div>}
                  {companyGstin && <div>GSTIN: {companyGstin}</div>}
                  <div style={{ fontWeight: "bold", marginTop: 4 }}>
                    TAX INVOICE / QUICK BILL
                  </div>
                </div>

                <div className="pos-th-divider" />

                <div className="pos-th-row">
                  <span>Inv: {savedResult.invoice.invoiceNumber}</span>
                  <span>{getTodayDate()}</span>
                </div>
                <div className="pos-th-row">
                  <span>Customer: {savedResult.invoice.customerName}</span>
                </div>
                {savedResult.invoice.customerPhone && (
                  <div className="pos-th-row">
                    <span>Mobile: {savedResult.invoice.customerPhone}</span>
                  </div>
                )}

                <div className="pos-th-divider" />

                <div className="pos-th-items-head">
                  <div className="pos-th-col-name">Item</div>
                  <div className="pos-th-col-qty">Qty</div>
                  <div className="pos-th-col-rate">Rate</div>
                  <div className="pos-th-col-total">Amt</div>
                </div>

                {(savedResult.invoice.items || []).map((it, i) => (
                  <div key={i} className="pos-th-item-row">
                    <div style={{ fontWeight: 600 }}>{it.productName}</div>
                    <div className="pos-th-row" style={{ fontSize: "11px" }}>
                      <span>
                        {it.quantity} x {formatPaise(it.unitRatePaise)}
                        {it.discountPercent > 0 ? ` (-${it.discountPercent}%)` : ""}
                      </span>
                      <span>{formatPaise(it.totalAmountPaise)}</span>
                    </div>
                  </div>
                ))}

                <div className="pos-th-divider" />

                <div className="pos-th-row">
                  <span>Taxable:</span>
                  <span>{formatPaise(savedResult.invoice.taxableAmountPaise)}</span>
                </div>
                <div className="pos-th-row">
                  <span>GST:</span>
                  <span>
                    {formatPaise(
                      (savedResult.invoice.cgstAmountPaise || 0) +
                        (savedResult.invoice.sgstAmountPaise || 0) +
                        (savedResult.invoice.igstAmountPaise || 0)
                    )}
                  </span>
                </div>
                <div
                  className="pos-th-row"
                  style={{ fontSize: "14px", fontWeight: "bold", marginTop: 4 }}
                >
                  <span>GRAND TOTAL:</span>
                  <span>{formatPaise(savedResult.invoice.totalAmountPaise)}</span>
                </div>

                <div className="pos-th-divider" />

                <div className="pos-th-row">
                  <span>Mode: {savedResult.invoice.paymentMode || paymentMode}</span>
                  <span>Paid: {formatPaise(savedResult.invoice.paidAmountPaise)}</span>
                </div>
                {(savedResult.invoice.paymentMode || paymentMode) === "CASH" && (
                  <>
                    <div className="pos-th-row">
                      <span>Tendered:</span>
                      <span>{fmtCurrency(savedResult.cashTendered)}</span>
                    </div>
                    <div className="pos-th-row">
                      <span>Change:</span>
                      <span>{fmtCurrency(savedResult.changeToReturn)}</span>
                    </div>
                  </>
                )}

                {paymentMode === "UPI" && (
                  <div className="pos-thermal-center" style={{ marginTop: 10 }}>
                    <QRCodeSVG
                      value={`upi://pay?pa=${upiId}&pn=${encodeURIComponent(
                        companyName
                      )}&am=${((savedResult.invoice.totalAmountPaise || 0) / 100).toFixed(
                        2
                      )}&cu=INR`}
                      size={88}
                    />
                    <div style={{ fontSize: "10px", marginTop: 4 }}>
                      Scan & Pay via UPI
                    </div>
                  </div>
                )}

                <div
                  className="pos-thermal-center"
                  style={{ marginTop: 10, fontSize: "11px" }}
                >
                  *** Thank You! Visit Again! ***
                </div>
              </div>
            </div>

            <div className="qb-modal-actions-wrap">
              <button
                type="button"
                className="pos-btn-print"
                style={{ flex: "1 1 130px" }}
                onClick={() => window.print()}
              >
                <Printer size={15} /> Thermal Print
              </button>

              <PrintInvoiceButton
                invoice={savedResult.invoice}
                invoiceNumber={savedResult.invoice.invoiceNumber}
                className="pos-btn-icon-subtle"
                label="GST Invoice PDF"
              />

              <ShareInvoiceButton row={savedResult.invoice} />

              <button
                type="button"
                className="pos-btn-icon-subtle"
                onClick={() =>
                  navigate(SALES_PATHS.view(savedResult.invoice.invoiceNumber))
                }
                title="Open Sales Invoice details"
              >
                <ExternalLink size={14} /> Open
              </button>

              <button
                type="button"
                className="pos-btn-new-sale"
                style={{ flex: "1 1 100%" }}
                onClick={resetForNextCustomer}
              >
                <Plus size={16} /> Next Customer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Counter Shift & Daily Z-Report */}
      {showShiftModal && (
        <div className="pos-modal-overlay" onClick={() => setShowShiftModal(false)}>
          <div
            className="pos-modal-card pos-held-modal"
            style={{ maxWidth: 520 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pos-modal-header">
              <h3>
                <Wallet size={18} className="text-primary" />
                <span>Counter Shift & Daily Z-Report</span>
              </h3>
              <button
                type="button"
                className="pos-modal-close"
                onClick={() => setShowShiftModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="pos-receipt-scroll" style={{ background: "#ffffff" }}>
              {shiftLoading ? (
                <p style={{ textAlign: "center", color: "#64748b", padding: 20 }}>
                  Loading shift & daily summary...
                </p>
              ) : (
                <>
                  <h4 style={{ margin: "0 0 8px", fontSize: "0.86rem", color: "#0f172a" }}>
                    Today&apos;s Quick Bill Summary (Z-Report)
                  </h4>
                  <div className="qb-shift-grid">
                    <div className="qb-shift-stat">
                      <span>Bills / Gross Sales</span>
                      <strong>
                        {shiftData.todaySummary?.totalBills || 0} bills ·{" "}
                        {formatPaise(shiftData.todaySummary?.grossSalesPaise || 0)}
                      </strong>
                    </div>
                    <div className="qb-shift-stat">
                      <span>Cash Collected</span>
                      <strong>{formatPaise(shiftData.todaySummary?.cashPaise || 0)}</strong>
                    </div>
                    <div className="qb-shift-stat">
                      <span>UPI / Card / Bank</span>
                      <strong>
                        {formatPaise(
                          (shiftData.todaySummary?.upiPaise || 0) +
                            (shiftData.todaySummary?.cardPaise || 0) +
                            (shiftData.todaySummary?.bankTransferPaise || 0)
                        )}
                      </strong>
                    </div>
                    <div className="qb-shift-stat">
                      <span>Credit / Pending Due</span>
                      <strong>
                        {formatPaise(shiftData.todaySummary?.creditOutstandingPaise || 0)}
                      </strong>
                    </div>
                  </div>

                  {shiftData.activeShift ? (
                    <div className="qb-split-box" style={{ marginBottom: 12 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem", fontWeight: 700 }}>
                        <span>Active Shift: {shiftData.activeShift.shiftNumber}</span>
                        <span style={{ color: "#15803d" }}>
                          Expected Drawer: {formatPaise(shiftData.liveSummary?.expectedCashPaise || 0)}
                        </span>
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
                        Opening Float: {formatPaise(shiftData.activeShift.openingCashPaise)} · Cash Sales:{" "}
                        {formatPaise(shiftData.liveSummary?.cashPaise || 0)}
                      </div>
                      <div style={{ display: "flex", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className="qb-ref-input"
                          placeholder="Counted Cash in Drawer (₹)"
                          value={closingCashInput}
                          onChange={(e) => setClosingCashInput(e.target.value)}
                        />
                        <button
                          type="button"
                          className="pos-btn-new-sale"
                          style={{ flex: "0 0 auto", background: "#dc2626" }}
                          onClick={async () => {
                            try {
                              await salesInvoiceApi.closeShift({
                                shiftId: shiftData.activeShift._id,
                                closingDeclaredCash: Number(closingCashInput || 0),
                                notes: shiftNotes,
                              });
                              toast.success("Counter shift closed!");
                              setClosingCashInput("");
                              const [curRes, listRes] = await Promise.all([
                                salesInvoiceApi.getCurrentShift(),
                                salesInvoiceApi.getShifts({ limit: 5 }),
                              ]);
                              setShiftData(curRes.data);
                              setShiftHistory(listRes.data?.data || []);
                            } catch (err) {
                              toast.error(err?.response?.data?.message || "Failed to close shift");
                            }
                          }}
                        >
                          Close Shift
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="qb-split-box" style={{ marginBottom: 12 }}>
                      <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "#0f172a" }}>
                        Open New Counter Shift
                      </div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className="qb-ref-input"
                          placeholder="Opening Cash Float (₹)"
                          value={openingCashInput}
                          onChange={(e) => setOpeningCashInput(e.target.value)}
                        />
                        <input
                          type="text"
                          className="qb-ref-input"
                          placeholder="Shift note (optional)"
                          value={shiftNotes}
                          onChange={(e) => setShiftNotes(e.target.value)}
                        />
                        <button
                          type="button"
                          className="pos-btn-new-sale"
                          style={{ flex: "0 0 auto" }}
                          onClick={async () => {
                            try {
                              await salesInvoiceApi.openShift({
                                openingCash: Number(openingCashInput || 0),
                                warehouseId: warehouseId || undefined,
                                notes: shiftNotes,
                              });
                              toast.success("Counter shift opened!");
                              const [curRes, listRes] = await Promise.all([
                                salesInvoiceApi.getCurrentShift(),
                                salesInvoiceApi.getShifts({ limit: 5 }),
                              ]);
                              setShiftData(curRes.data);
                              setShiftHistory(listRes.data?.data || []);
                            } catch (err) {
                              toast.error(err?.response?.data?.message || "Failed to open shift");
                            }
                          }}
                        >
                          Open Shift
                        </button>
                      </div>
                    </div>
                  )}

                  {shiftHistory.length > 0 && (
                    <div>
                      <h4 style={{ margin: "0 0 6px", fontSize: "0.8rem", color: "#475569" }}>
                        Recent Shifts
                      </h4>
                      {shiftHistory.map((s) => (
                        <div key={s._id} className="pos-held-item-row" style={{ padding: "8px 10px" }}>
                          <div className="pos-held-meta-left">
                            <span className="pos-held-customer">
                              {s.shiftNumber} · {s.status}
                            </span>
                            <span className="pos-held-time">
                              Bills: {s.summary?.totalBills || 0} · Sales:{" "}
                              {formatPaise(s.summary?.grossSalesPaise || 0)} · Variance:{" "}
                              {formatPaise(s.variancePaise || 0)}
                            </span>
                          </div>
                          <span style={{ fontSize: "0.72rem", color: "#64748b" }}>
                            {new Date(s.openedAt).toLocaleDateString("en-IN")}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Held Bills */}
      {showHeldModal && (
        <div className="pos-modal-overlay" onClick={() => setShowHeldModal(false)}>
          <div
            className="pos-modal-card pos-held-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pos-modal-header">
              <h3>
                <PauseCircle size={18} className="text-warning" />
                <span>Held Quick Bills ({heldBills.length})</span>
              </h3>
              <button
                type="button"
                className="pos-modal-close"
                onClick={() => setShowHeldModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="pos-receipt-scroll">
              {heldBills.length === 0 ? (
                <div className="pos-empty-cart">
                  <p className="pos-empty-cart-text">No held bills</p>
                </div>
              ) : (
                heldBills.map((b) => (
                  <div key={b.id} className="pos-held-item-row">
                    <div className="pos-held-meta-left">
                      <span className="pos-held-customer">
                        {b.walkInName ||
                          b.selectedSavedCustomer?.customerName ||
                          "Walk-in Customer"}
                        {b.walkInPhone ? ` (${b.walkInPhone})` : ""}
                      </span>
                      <span className="pos-held-time">
                        {b.timestamp} • {b.itemCount} Items •{" "}
                        <strong>{fmtCurrency(b.grandTotal)}</strong>
                      </span>
                    </div>

                    <div className="pos-held-actions">
                      <button
                        type="button"
                        className="pos-btn-icon-subtle"
                        style={{
                          color: "#16a34a",
                          borderColor: "#86efac",
                          background: "#f0fdf4",
                        }}
                        onClick={() => handleRecallBill(b)}
                      >
                        <PlayCircle size={15} /> Resume
                      </button>
                      <button
                        type="button"
                        className="pos-btn-icon-subtle"
                        style={{ color: "#dc2626" }}
                        onClick={() =>
                          setHeldBills((prev) => prev.filter((x) => x.id !== b.id))
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Camera Barcode Scanner */}
      <ScanBarcodeModal
        open={cameraModalOpen}
        onClose={() => setCameraModalOpen(false)}
        onFound={(item) => {
          setCameraModalOpen(false);
          if (item?.product) {
            addToCart(item.product, Number(item.packaging?.conversionQuantity) || 1);
          } else if (item) {
            addToCart(item, 1);
          }
        }}
        onUnknown={({ barcode }) => {
          setCameraModalOpen(false);
          setUnknownBarcodeModal({ open: true, barcode: barcode || "", quantity: 1 });
        }}
      />

      {/* Mobile Scan Session */}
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
              Start a session below → scan QR with your phone → scanned items appear in Quick Bill in real time.
            </p>
            <ScanSessionPanel
              key={mobileScanKey}
              documentType="SALES"
              onItemsChange={applyScanLines}
              onEnd={endScanSession}
            />
          </div>
        </div>
      )}

      {/* Unknown Barcode Resolver */}
      {unknownBarcodeModal.open && (
        <UnknownBarcodeModal
          barcode={unknownBarcodeModal.barcode}
          quantity={unknownBarcodeModal.quantity}
          allProducts={products}
          onClose={() =>
            setUnknownBarcodeModal({ open: false, barcode: "", quantity: 1 })
          }
          onResolved={(product, addedQty) => {
            addToCart(product, addedQty || unknownBarcodeModal.quantity);
            setProducts((prev) => {
              const pId = String(product._id || product.id);
              return prev.some((p) => String(p._id || p.id) === pId)
                ? prev
                : [product, ...prev];
            });
            setUnknownBarcodeModal({ open: false, barcode: "", quantity: 1 });
          }}
        />
      )}
    </div>
  );
}
