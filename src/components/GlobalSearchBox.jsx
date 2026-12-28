import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  Building2,
  Compass,
  FileText,
  Loader2,
  Package,
  Receipt,
  Search,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
  X,
} from "lucide-react";

import apiClient from "../services/apiClient";
import routes from "../config/routes";

const QUICK_PAGES = [
  { title: "Dashboard", subtitle: "Business overview", route: routes.dashboard.index, keywords: "home overview metrics" },
  { title: "Sales Invoices", subtitle: "Sales · Billing & Invoices", route: routes.sales.invoices, keywords: "sales invoice bill" },
  { title: "Create Sales Invoice", subtitle: "Sales · New Invoice", route: routes.sales.createInvoice, keywords: "new invoice bill" },
  { title: "Quick Bill", subtitle: "Sales · Walk-in / Outside Customer Bill", route: routes.sales.quickBill, keywords: "quick bill walkin retail counter dmart mobile" },
  { title: "Recurring Invoices", subtitle: "Sales · Automated Repeat Billing", route: routes.sales.recurringInvoices, keywords: "recurring subscription retainer repeat invoice" },
  { title: "POS Billing", subtitle: "Sales · Counter POS", route: routes.sales.pos, keywords: "pos point of sale counter" },
  { title: "Sales Quotations", subtitle: "Sales · Estimates", route: routes.sales.quotations, keywords: "quote estimate" },
  { title: "Sales Orders", subtitle: "Sales · Orders", route: routes.sales.orders, keywords: "so order" },
  { title: "Delivery Notes", subtitle: "Sales · Dispatch & Challan", route: routes.sales.delivery, keywords: "challan delivery dispatch" },
  { title: "Sales Returns", subtitle: "Sales · Credit Note Returns", route: routes.sales.returns, keywords: "return credit note" },
  { title: "Customer Receipts", subtitle: "Sales · Collections", route: routes.customerReceipts.list, keywords: "receipt collection payment" },
  { title: "Purchase Bills", subtitle: "Purchase · Supplier Bills", route: routes.purchase.invoices, keywords: "purchase bill vendor invoice" },
  { title: "Purchase Orders", subtitle: "Purchase · Orders", route: routes.purchase.orders, keywords: "po purchase order" },
  { title: "Purchase Requisitions", subtitle: "Purchase · Internal Indents", route: routes.purchase.requisitions, keywords: "pr requisition indent" },
  { title: "Purchase RFQs", subtitle: "Purchase · Request for Quote", route: routes.purchase.rfq, keywords: "rfq tender quote" },
  { title: "Supplier Quotations", subtitle: "Purchase · Vendor Quotes", route: routes.purchase.supplierQuotations, keywords: "supplier quote offer" },
  { title: "Goods Receipts (GRN)", subtitle: "Purchase · Inward Material", route: routes.purchase.grn, keywords: "grn goods receipt inward" },
  { title: "Purchase Returns", subtitle: "Purchase · Debit Note Returns", route: routes.purchase.returns, keywords: "purchase return debit note" },
  { title: "Supplier Payments", subtitle: "Purchase · Vendor Payouts", route: routes.supplierPayments.list, keywords: "payment payout vendor" },
  { title: "Customers", subtitle: "Parties · Customer Directory", route: routes.customers.list, keywords: "customer client party" },
  { title: "Suppliers", subtitle: "Parties · Vendor Directory", route: routes.suppliers.list, keywords: "supplier vendor party" },
  { title: "Products", subtitle: "Inventory · Catalog & Stock", route: routes.inventory.products, keywords: "product item sku stock" },
  { title: "Stock Valuation", subtitle: "Inventory · Valuation", route: routes.inventory.valuation, keywords: "stock valuation report" },
  { title: "Stock Transfers", subtitle: "Inventory · Warehouse Transfers", route: routes.inventory.transfer, keywords: "transfer warehouse" },
  { title: "Warehouses", subtitle: "Inventory · Locations", route: routes.inventory.warehouses, keywords: "warehouse godown" },
  { title: "Expenses", subtitle: "Accounting · Expense Vouchers", route: routes.expenses.list, keywords: "expense voucher bill" },
  { title: "Credit & Debit Notes", subtitle: "Accounting · Adjustment Notes", route: routes.note.notes, keywords: "credit debit note" },
  { title: "Journal Vouchers", subtitle: "Accounting · Journals", route: routes.accounting.journal, keywords: "journal jv entry" },
  { title: "Daybook", subtitle: "Accounting · Daily Transactions", route: routes.accounting.daybook, keywords: "daybook daily" },
  { title: "Ledgers", subtitle: "Accounting · Chart of Accounts", route: routes.accounting.createLedger, keywords: "ledger chart accounts" },
  { title: "Trial Balance", subtitle: "Accounting · Reports", route: routes.accounting.trialBalance, keywords: "trial balance" },
  { title: "Profit & Loss", subtitle: "Accounting · Financial Statement", route: routes.reports.pl, keywords: "profit loss p&l income" },
  { title: "Balance Sheet", subtitle: "Accounting · Financial Position", route: routes.accounting.balancesheet, keywords: "balance sheet assets liabilities" },
  { title: "Customer Outstanding", subtitle: "Receivables & Ageing", route: routes.customers.outstanding, keywords: "outstanding receivable due" },
  { title: "Supplier Outstanding", subtitle: "Payables & Ageing", route: routes.suppliers.outstanding, keywords: "outstanding payable due" },
  { title: "GST Summary", subtitle: "GST & Tax", route: routes.tax.summary, keywords: "gst tax summary" },
  { title: "GST Returns (CA Filing)", subtitle: "GST · GSTR-1, 3B, 2B, CA Excel & JSON", route: routes.tax.gstReturns, keywords: "gst return filing gstr1 gstr3b gstr2b ca arn" },
  { title: "GSTR Reports", subtitle: "GST · GSTR-1 / GSTR-3B", route: routes.tax.gstReports, keywords: "gstr gstr1 gstr3b" },
  { title: "Employees & Payroll", subtitle: "HR · Staff & Salary", route: routes.hr.payroll, keywords: "hr employee payroll salary" },
  { title: "Print Templates", subtitle: "Settings · Print & PDF Layouts", route: "/settings/print-templates", keywords: "print template design pdf" },
  { title: "Company Settings", subtitle: "Settings · Business Profile", route: routes.settings.company, keywords: "company profile gstin bank" },
  { title: "Messaging Settings", subtitle: "Settings · WhatsApp & Email", route: "/settings/messaging", keywords: "whatsapp email messaging" },
];

const formatAmount = (paise) => {
  if (typeof paise !== "number" || !Number.isFinite(paise)) return "";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(paise / 100);
};

const iconForType = (type) => {
  switch (type) {
    case "page":
      return Compass;
    case "customer":
      return Users;
    case "supplier":
      return Building2;
    case "product":
      return Package;
    case "salesOrder":
    case "purchaseOrder":
    case "salesQuotation":
      return ShoppingCart;
    case "delivery":
      return Truck;
    case "customerReceipt":
    case "supplierPayment":
    case "expense":
      return Wallet;
    case "ledger":
      return BookOpen;
    case "invoice":
    case "purchaseBill":
      return Receipt;
    default:
      return FileText;
  }
};

export default function GlobalSearchBox() {
  const navigate = useNavigate();
  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const abortRef = useRef(null);

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [remoteResults, setRemoteResults] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);

  const trimmed = query.trim();

  const pageMatches = useMemo(() => {
    if (!trimmed) return QUICK_PAGES.slice(0, 6).map((p) => ({ ...p, type: "page", category: "Pages" }));
    const needle = trimmed.toLowerCase();
    return QUICK_PAGES.filter(
      (p) =>
        p.title.toLowerCase().includes(needle) ||
        p.subtitle.toLowerCase().includes(needle) ||
        p.keywords.toLowerCase().includes(needle),
    )
      .slice(0, 5)
      .map((p) => ({ ...p, type: "page", category: "Pages" }));
  }, [trimmed]);

  useEffect(() => {
    if (!trimmed) {
      abortRef.current?.abort();
      setRemoteResults([]);
      setLoading(false);
      return undefined;
    }

    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        setLoading(true);
        const res = await apiClient.get("/global-search", {
          params: { q: trimmed, limit: 4 },
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setRemoteResults(Array.isArray(res?.data?.results) ? res.data.results : []);
        }
      } catch (err) {
        if (err?.name !== "CanceledError" && err?.code !== "ERR_CANCELED") {
          setRemoteResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [trimmed]);

  const combinedItems = useMemo(
    () => [...remoteResults, ...pageMatches],
    [remoteResults, pageMatches],
  );

  const groupedSections = useMemo(() => {
    const map = new Map();
    combinedItems.forEach((item, flatIndex) => {
      const cat = item.category || "Results";
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat).push({ ...item, flatIndex });
    });
    return Array.from(map.entries());
  }, [combinedItems]);

  useEffect(() => {
    setActiveIndex(combinedItems.length > 0 ? 0 : -1);
  }, [combinedItems.length, trimmed]);

  useEffect(() => {
    const onDocDown = (e) => {
      if (!wrapperRef.current?.contains(e.target)) {
        setOpen(false);
      }
    };
    const onGlobalKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    document.addEventListener("keydown", onGlobalKey);
    return () => {
      document.removeEventListener("mousedown", onDocDown);
      document.removeEventListener("keydown", onGlobalKey);
    };
  }, []);

  const selectItem = (item) => {
    if (!item?.route) return;
    setOpen(false);
    setQuery("");
    navigate(item.route);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (!open && (e.key === "ArrowDown" || e.key === "Enter")) {
      setOpen(true);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) =>
        combinedItems.length ? (prev + 1) % combinedItems.length : -1,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        combinedItems.length
          ? (prev - 1 + combinedItems.length) % combinedItems.length
          : -1,
      );
    } else if (e.key === "Enter" && activeIndex >= 0 && combinedItems[activeIndex]) {
      e.preventDefault();
      selectItem(combinedItems[activeIndex]);
    }
  };

  return (
    <div className="global-search" ref={wrapperRef}>
      <div className="search-box">
        <Search size={18} />

        <input
          ref={inputRef}
          type="text"
          value={query}
          placeholder="Search anything... (Customer, Invoice, Product, etc.)"
          aria-label="Global search"
          aria-expanded={open}
          aria-autocomplete="list"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
        />

        {loading && <Loader2 size={15} className="gs-spin" />}

        {query ? (
          <button
            type="button"
            className="gs-clear"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              setRemoteResults([]);
              inputRef.current?.focus();
            }}
          >
            <X size={15} />
          </button>
        ) : (
          <kbd className="gs-kbd">Ctrl+K</kbd>
        )}
      </div>

      {open && (
        <div className="gs-dropdown" role="listbox">
          {groupedSections.length === 0 ? (
            <div className="gs-empty">
              {loading ? "Searching across records..." : `No matches found for "${trimmed}"`}
            </div>
          ) : (
            groupedSections.map(([category, items]) => (
              <div key={category} className="gs-group">
                <div className="gs-group-title">{category}</div>
                {items.map((item) => {
                  const Icon = iconForType(item.type);
                  const isActive = item.flatIndex === activeIndex;
                  return (
                    <button
                      key={`${item.type}-${item.id || item.route}-${item.flatIndex}`}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      className={`gs-item ${isActive ? "gs-item-active" : ""}`}
                      onMouseEnter={() => setActiveIndex(item.flatIndex)}
                      onClick={() => selectItem(item)}
                    >
                      <span className="gs-item-icon">
                        <Icon size={16} />
                      </span>
                      <span className="gs-item-body">
                        <strong>{item.title}</strong>
                        {item.subtitle && <small>{item.subtitle}</small>}
                      </span>
                      {typeof item.amountPaise === "number" && (
                        <span className="gs-item-amt">{formatAmount(item.amountPaise)}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
