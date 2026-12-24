import { Component, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Maximize2, Minimize2, Printer, Download } from "lucide-react";
import {
  INVOICE_TEMPLATES,
  EWAY_TEMPLATES,
  DELIVERY_TEMPLATES,
  PURCHASE_BILL_TEMPLATES,
  PURCHASE_RETURN_TEMPLATES,
  SALES_RETURN_TEMPLATES,
  GOODS_RECEIPT_TEMPLATES,
  SALES_ORDER_TEMPLATES,
  SALES_QUOTATION_TEMPLATES,
  PURCHASE_ORDER_TEMPLATES,
  CUSTOMER_RECEIPT_TEMPLATES,
  SUPPLIER_PAYMENT_TEMPLATES,
  ACCOUNTING_NOTE_TEMPLATES,
  EXPENSE_TEMPLATES,
  PURCHASE_REQUISITION_TEMPLATES,
  PURCHASE_RFQ_TEMPLATES,
  SUPPLIER_QUOTATION_TEMPLATES,
  PAPERS,
  DEFAULTS,
} from "./templates.config";
import InvoiceTemplate from "./InvoiceTemplate";
import EwayBillTemplate from "./EwayBillTemplate";
import DeliveryNoteTemplate from "./DeliveryNoteTemplate";
import PurchaseBillTemplate from "./PurchaseBillTemplate";
import PurchaseReturnTemplate from "./PurchaseReturnTemplate";
import SalesReturnTemplate from "./SalesReturnTemplate";
import GoodsReceiptTemplate from "./GoodsReceiptTemplate";
import {
  SalesOrderTemplate,
  SalesQuotationTemplate,
  PurchaseOrderTemplate,
  PurchaseRequisitionTemplate,
  PurchaseRfqTemplate,
  SupplierQuotationTemplate,
} from "./CommercialOrderTemplate";
import {
  CustomerReceiptTemplate,
  SupplierPaymentTemplate,
  AccountingNoteTemplate,
  ExpenseTemplate,
} from "./FinancialVoucherTemplate";

import { STORAGE_KEY } from "./templates.config";

/* Same keys as the backend printKind */
const DOCS = {
  invoice: { list: INVOICE_TEMPLATES, Doc: InvoiceTemplate },
  eway: { list: EWAY_TEMPLATES, Doc: EwayBillTemplate },
  delivery: { list: DELIVERY_TEMPLATES, Doc: DeliveryNoteTemplate },
  purchaseBill: { list: PURCHASE_BILL_TEMPLATES, Doc: PurchaseBillTemplate },
  purchaseReturn: { list: PURCHASE_RETURN_TEMPLATES, Doc: PurchaseReturnTemplate },
  salesReturn: { list: SALES_RETURN_TEMPLATES, Doc: SalesReturnTemplate },
  goodsReceipt: { list: GOODS_RECEIPT_TEMPLATES, Doc: GoodsReceiptTemplate },
  salesOrder: { list: SALES_ORDER_TEMPLATES, Doc: SalesOrderTemplate },
  salesQuotation: { list: SALES_QUOTATION_TEMPLATES, Doc: SalesQuotationTemplate },
  purchaseOrder: { list: PURCHASE_ORDER_TEMPLATES, Doc: PurchaseOrderTemplate },
  customerReceipt: { list: CUSTOMER_RECEIPT_TEMPLATES, Doc: CustomerReceiptTemplate },
  supplierPayment: { list: SUPPLIER_PAYMENT_TEMPLATES, Doc: SupplierPaymentTemplate },
  accountingNote: { list: ACCOUNTING_NOTE_TEMPLATES, Doc: AccountingNoteTemplate },
  expense: { list: EXPENSE_TEMPLATES, Doc: ExpenseTemplate },
  purchaseRequisition: { list: PURCHASE_REQUISITION_TEMPLATES, Doc: PurchaseRequisitionTemplate },
  purchaseRfq: { list: PURCHASE_RFQ_TEMPLATES, Doc: PurchaseRfqTemplate },
  supplierQuotation: { list: SUPPLIER_QUOTATION_TEMPLATES, Doc: SupplierQuotationTemplate },
};

const getLocalSelectedTemplate = (printKind) => {
  try {
    const paramTpl = new URLSearchParams(window.location.search).get("templateId");
    if (paramTpl) return paramTpl;
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return saved?.[printKind] || undefined;
  } catch {
    return undefined;
  }
};

/* e.g. http://localhost:5001 or https://truebillapi.trustiqtech.com */
const RAW_ORIGIN =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_BACKEND_ORIGIN ||
  (import.meta.env.PROD ? "https://truebillapi.trustiqtech.com/api" : "");
const ORIGIN = RAW_ORIGIN.replace(/\/api\/?$/, "").replace(/\/$/, "");

const fail = (message) => {
  window.__PDF_ERROR_MSG__ = String(message || "");
  window.__PDF_ERROR__ = true;
  console.error("Print page error:", message);
};

const frames = () =>
  new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

/* Any template crash fails fast instead of leaving the server waiting */
class Guard extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    fail(error?.message || "Template render failed");
  }
  render() {
    return this.state.failed ? <p>Document unavailable.</p> : this.props.children;
  }
}

export default function PublicDocumentPrint() {
  const params = useParams();
  const rawToken = params.token || params.docType || "";
  const token = String(rawToken)
    .replace(/^(?:\{\{\d+\}\}|%7B%7B\d+%7D%7D)+/i, "")
    .trim();
  const searchParams =
    typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const renderMode = searchParams?.get("render");
  const isImageRender = renderMode === "image";
  const isPdfRender =
    renderMode === "pdf" ||
    isImageRender ||
    searchParams?.get("embed") === "1" ||
    (typeof navigator !== "undefined" && Boolean(navigator.webdriver));
  const [data, setData] = useState(null);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth : 1024,
  );
  const [docSize, setDocSize] = useState({ width: 794, height: 1123 });
  const [zoomMode, setZoomMode] = useState("fit"); // "fit" | "full"
  const ref = useRef(null);

  useEffect(() => {
    const updateViewport = () => setViewportWidth(window.innerWidth || 1024);
    window.addEventListener("resize", updateViewport);
    window.addEventListener("orientationchange", updateViewport);
    return () => {
      window.removeEventListener("resize", updateViewport);
      window.removeEventListener("orientationchange", updateViewport);
    };
  }, []);

  useEffect(() => {
    document.body.style.margin = "0";

    const fetchUrl = `${ORIGIN}/api/public/document-data/${encodeURIComponent(token)}`;

    fetch(fetchUrl)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Data request failed: HTTP ${r.status}`))))
      .then(setData)
      .catch((e) => {
        fail(e.message);
        setData({ error: true });
      });
  }, [token]);

  useEffect(() => {
    if (!data || data.error) return;

    if (!DOCS[data.printKind]) {
      fail(`Unknown document kind: ${data.printKind}`);
      return;
    }

    (async () => {
      try {
        await frames();
        const el = ref.current;
        if (!el) throw new Error("Document element missing");

        await Promise.all(
          [...el.querySelectorAll("img")].map((img) =>
            img.complete
              ? null
              : new Promise((res) => {
                  img.onload = img.onerror = res;
                  setTimeout(res, 5000); // never wait forever for a slow logo
                }),
          ),
        );
        if (document.fonts?.ready) await document.fonts.ready;

        const naturalWidth = Math.max(el.offsetWidth || 0, el.scrollWidth || 0, 220);
        const naturalHeight = Math.max(el.scrollHeight || 0, el.offsetHeight || 0, 200);
        setDocSize({ width: naturalWidth, height: naturalHeight });

        const { list } = DOCS[data.printKind];
        const effectiveTemplateId = data.templateId || getLocalSelectedTemplate(data.printKind);
        const cfg = list.find((t) => t.id === effectiveTemplateId) || list[0];
        const paper = PAPERS[cfg.paper || DEFAULTS.paper];
        const thermal = cfg.layout === "thermal";

        window.__PDF_PAPER__ = {
          w: paper.w,
          // Thermal receipts become one tall page measured from the content
          h: thermal ? Math.ceil((el.scrollHeight * 25.4) / 96) + 2 : paper.h,
        };
        window.__PDF_READY__ = true;
      } catch (e) {
        fail(e?.message);
      }
    })();
  }, [data]);

  useEffect(() => {
    if (isPdfRender || !data || data.error) return undefined;
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const measure = () => {
      const w = Math.max(el.offsetWidth || 0, el.scrollWidth || 0);
      const h = Math.max(el.scrollHeight || 0, el.offsetHeight || 0);
      if (w > 0 && h > 0) {
        setDocSize((prev) =>
          prev.width === w && prev.height === h ? prev : { width: w, height: h },
        );
      }
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [data, isPdfRender]);

  if (!data) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f8fafc",
          color: "#475569",
          fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
          fontSize: 14,
          padding: 20,
        }}
      >
        Loading document...
      </div>
    );
  }
  if (data.error || !DOCS[data.printKind]) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f8fafc",
          color: "#dc2626",
          fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
          fontSize: 14,
          padding: 20,
          textAlign: "center",
        }}
      >
        Document unavailable.
      </div>
    );
  }

  const { Doc } = DOCS[data.printKind];

  const docNum =
    data.document?.invoiceNumber ||
    data.document?.billNumber ||
    data.document?.deliveryNoteNumber ||
    data.document?.orderNumber ||
    data.document?.quotationNumber ||
    data.document?.returnNumber ||
    data.document?.receiptNumber ||
    data.document?.paymentNumber ||
    data.document?.noteNumber ||
    data.document?.expenseNumber ||
    data.document?.requisitionNumber ||
    data.document?.rfqNumber ||
    "";

  const KIND_LABELS = {
    invoice: "Sales Invoice",
    purchaseBill: "Purchase Bill",
    delivery: "Delivery Note",
    eway: "E-Way Bill",
    salesOrder: "Sales Order",
    salesQuotation: "Sales Quotation",
    salesReturn: "Sales Return",
    purchaseReturn: "Purchase Return",
    goodsReceipt: "Goods Receipt",
    purchaseOrder: "Purchase Order",
    customerReceipt: "Customer Receipt",
    supplierPayment: "Supplier Payment Voucher",
    accountingNote: data.document?.noteType === "DEBIT_NOTE" ? "Debit Note" : "Credit Note",
    expense: "Expense Voucher",
    purchaseRequisition: "Purchase Requisition",
    purchaseRfq: "Purchase RFQ",
    supplierQuotation: "Supplier Quotation",
  };
  const kindLabel = KIND_LABELS[data.printKind] || data.printKind;

  if (isPdfRender) {
    return (
      <div
        className={isImageRender ? "public-doc-pdf-root public-doc-image-root" : "public-doc-pdf-root"}
        style={{
          margin: 0,
          padding: 0,
          background: "#ffffff",
          ...(isImageRender ? { display: "inline-block", width: "max-content" } : {}),
        }}
      >
        {isImageRender && (
          <style>{`
            .public-doc-image-root .doc[data-paper] { min-height: 0 !important; height: auto !important; }
            .public-doc-image-root .doc .grow,
            .public-doc-image-root .doc .xd-grow { flex: 0 0 auto !important; }
            .public-doc-image-root .doc .grow table.items { flex: 0 0 auto !important; }
            .public-doc-image-root .doc tr.fill { display: none !important; }
          `}</style>
        )}
        <div ref={ref} style={{ margin: 0, background: "#ffffff" }}>
          <Guard>
            <Doc
              invoice={data.document}
              templateId={data.templateId || getLocalSelectedTemplate(data.printKind)}
              company={data.company}
            />
          </Guard>
        </div>
      </div>
    );
  }

  const sideMargin = viewportWidth < 640 ? 16 : 32;
  const availableWidth = Math.max(260, viewportWidth - sideMargin);
  const fitScale =
    docSize.width > availableWidth
      ? Math.max(0.25, Math.min(1, Number((availableWidth / docSize.width).toFixed(4))))
      : 1;
  const canToggleZoom = fitScale < 0.99;
  const activeScale = zoomMode === "fit" ? fitScale : 1;
  const isScaled = activeScale < 0.999;
  const scaledWidth = Math.round(docSize.width * activeScale);
  const scaledHeight = Math.round(docSize.height * activeScale);

  return (
    <div
      className="public-doc-container"
      style={{
        margin: 0,
        padding: 0,
        background: "#f1f5f9",
        minHeight: "100vh",
        width: "100%",
        maxWidth: "100vw",
        overflowX: "hidden",
      }}
    >
      <style>{`
        .public-doc-toolbar {
          position: sticky;
          top: 0;
          z-index: 9999;
          background: #ffffff;
          border-bottom: 1px solid #e2e8f0;
          padding: 12px 24px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
          box-shadow: 0 1px 4px rgba(0,0,0,0.06);
          font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }
        .public-doc-info {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
          flex: 1 1 auto;
        }
        .public-doc-badge {
          background: #eff6ff;
          color: #1d4ed8;
          border: 1px solid #bfdbfe;
          border-radius: 9999px;
          padding: 3px 10px;
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          white-space: nowrap;
        }
        .public-doc-title {
          font-size: 15px;
          font-weight: 700;
          color: #0f172a;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .public-doc-btns {
          display: flex;
          gap: 8px;
          align-items: center;
          flex-wrap: wrap;
        }
        .public-doc-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          padding: 8px 14px;
          border-radius: 6px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.15s ease;
          border: 1px solid transparent;
          white-space: nowrap;
        }
        .public-doc-btn.print {
          background: #2563eb;
          color: #ffffff;
          border-color: #2563eb;
        }
        .public-doc-btn.print:hover {
          background: #1d4ed8;
        }
        .public-doc-btn.download {
          background: #ffffff;
          color: #0f172a;
          border-color: #cbd5e1;
        }
        .public-doc-btn.download:hover {
          background: #f8fafc;
        }
        .public-doc-btn.zoom {
          background: #f8fafc;
          color: #334155;
          border-color: #cbd5e1;
        }
        .public-doc-viewport {
          width: 100%;
          padding: 20px 16px 32px;
          box-sizing: border-box;
        }
        .public-doc-body {
          margin: 0 auto;
          background: #ffffff;
          border-radius: 8px;
          box-shadow: 0 4px 16px rgba(0,0,0,0.08);
          overflow: hidden;
          max-width: calc(100vw - 16px);
        }
        .public-doc-body.is-full-scroll {
          width: 100%;
          max-width: min(860px, 100%);
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }
        @media (max-width: 640px) {
          .public-doc-toolbar {
            padding: 10px 12px;
            gap: 8px;
          }
          .public-doc-info {
            width: 100%;
            justify-content: space-between;
          }
          .public-doc-btns {
            width: 100%;
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(96px, 1fr));
            gap: 6px;
          }
          .public-doc-btn {
            padding: 7px 10px;
            font-size: 12.5px;
          }
          .public-doc-viewport {
            padding: 10px 8px 24px;
          }
          .public-doc-body {
            border-radius: 6px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.08);
          }
        }
        @media print {
          body > #root {
            display: block !important;
          }
          .public-doc-toolbar, .no-print {
            display: none !important;
          }
          .public-doc-container,
          .public-doc-viewport {
            background: transparent !important;
            padding: 0 !important;
            margin: 0 !important;
            min-height: auto !important;
            width: auto !important;
            max-width: none !important;
            overflow: visible !important;
          }
          .public-doc-body,
          .public-doc-scale-box,
          .public-doc-scale-inner {
            width: auto !important;
            max-width: none !important;
            height: auto !important;
            margin: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            overflow: visible !important;
            transform: none !important;
          }
        }
      `}</style>

      <div className="public-doc-toolbar no-print">
        <div className="public-doc-info">
          <span className="public-doc-badge">{kindLabel}</span>
          <span className="public-doc-title">{docNum}</span>
        </div>
        <div className="public-doc-btns">
          {canToggleZoom && (
            <button
              type="button"
              className="public-doc-btn zoom"
              onClick={() => setZoomMode((m) => (m === "fit" ? "full" : "fit"))}
              title={zoomMode === "fit" ? "Switch to 100% scrollable view" : "Fit entire document to screen"}
            >
              {zoomMode === "fit" ? <Maximize2 size={14} /> : <Minimize2 size={14} />}
              <span>{zoomMode === "fit" ? "100% View" : "Fit Screen"}</span>
            </button>
          )}
          <button
            type="button"
            className="public-doc-btn print"
            onClick={() => window.print()}
          >
            <Printer size={15} />
            <span>Print</span>
          </button>
          <button
            type="button"
            className="public-doc-btn download"
            onClick={() => window.print()}
            title="In the print dialog, select 'Save as PDF' to download"
          >
            <Download size={15} />
            <span>Download PDF</span>
          </button>
        </div>
      </div>

      <div className="public-doc-viewport">
        <div
          className={`public-doc-body${!isScaled && docSize.width > availableWidth ? " is-full-scroll" : ""}`}
          style={{
            width: isScaled ? scaledWidth : Math.min(docSize.width, 860),
          }}
        >
          <div
            className="public-doc-scale-box"
            style={
              isScaled
                ? { width: scaledWidth, height: scaledHeight, overflow: "hidden" }
                : { width: "100%" }
            }
          >
            <div
              ref={ref}
              className="public-doc-scale-inner"
              style={{
                margin: 0,
                background: "#fff",
                width: isScaled ? docSize.width : "max-content",
                minWidth: "100%",
                transform: isScaled ? `scale(${activeScale})` : "none",
                transformOrigin: "top left",
              }}
            >
              <Guard>
                <Doc
                  invoice={data.document}
                  templateId={data.templateId || getLocalSelectedTemplate(data.printKind)}
                  company={data.company}
                />
              </Guard>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}