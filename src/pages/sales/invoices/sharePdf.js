import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

import api from "../../../services/api";
import salesInvoiceApi from "../../../services/modules/salesInvoiceApi";
import purchaseBillApi from "../../../services/modules/purchaseBills";
import noteApi from "../../../services/modules/noteApi";
import expenseApi from "../../../services/modules/expenseApi";
import { getTenantCompany } from "../../../invoice-templates/tenantCompany";
import {
  COMPANY,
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
  DEFAULT_SELECTED,
  STORAGE_KEY,
} from "../../../invoice-templates/templates.config";

const TEMPLATE_CATALOG_BY_KIND = {
  invoice: INVOICE_TEMPLATES,
  eway: EWAY_TEMPLATES,
  delivery: DELIVERY_TEMPLATES,
  purchaseBill: PURCHASE_BILL_TEMPLATES,
  purchaseReturn: PURCHASE_RETURN_TEMPLATES,
  salesReturn: SALES_RETURN_TEMPLATES,
  goodsReceipt: GOODS_RECEIPT_TEMPLATES,
  salesOrder: SALES_ORDER_TEMPLATES,
  salesQuotation: SALES_QUOTATION_TEMPLATES,
  purchaseOrder: PURCHASE_ORDER_TEMPLATES,
  customerReceipt: CUSTOMER_RECEIPT_TEMPLATES,
  supplierPayment: SUPPLIER_PAYMENT_TEMPLATES,
  accountingNote: ACCOUNTING_NOTE_TEMPLATES,
  expense: EXPENSE_TEMPLATES,
  purchaseRequisition: PURCHASE_REQUISITION_TEMPLATES,
  purchaseRfq: PURCHASE_RFQ_TEMPLATES,
  supplierQuotation: SUPPLIER_QUOTATION_TEMPLATES,
};

/* ------------------------------------------------------------------ */
/* Config & field extractors                                          */
/* ------------------------------------------------------------------ */

const resolveCompanyProfile = () => {
  const tenantCo = getTenantCompany();
  return {
    ...COMPANY,
    ...tenantCo,
    bank: {
      ...COMPANY.bank,
      ...(tenantCo.bank || {}),
    },
  };
};

const hexToRgb = (hex) => {
  const raw = String(hex || "").replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(raw)) return [29, 78, 216];
  return [
    parseInt(raw.slice(0, 2), 16),
    parseInt(raw.slice(2, 4), 16),
    parseInt(raw.slice(4, 6), 16),
  ];
};

const DOC_TITLE_BY_TYPE = {
  invoice: "TAX INVOICE",
  eway: "E-WAY BILL",
  delivery: "DELIVERY NOTE",
  purchaseBill: "PURCHASE BILL",
  purchaseReturn: "DEBIT NOTE / PURCHASE RETURN",
  salesReturn: "CREDIT NOTE / SALES RETURN",
  goodsReceipt: "GOODS RECEIPT NOTE",
  salesOrder: "SALES ORDER",
  salesQuotation: "SALES QUOTATION",
  purchaseOrder: "PURCHASE ORDER",
  customerReceipt: "PAYMENT RECEIPT",
  supplierPayment: "PAYMENT VOUCHER",
  accountingNote: "CREDIT / DEBIT NOTE",
  expense: "EXPENSE VOUCHER",
  purchaseRequisition: "PURCHASE REQUISITION",
  purchaseRfq: "REQUEST FOR QUOTATION",
  supplierQuotation: "SUPPLIER QUOTATION",
};

const getSelectedAccent = (printKind = "invoice") => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    const list = TEMPLATE_CATALOG_BY_KIND[printKind] || INVOICE_TEMPLATES;
    const id = saved?.[printKind] || DEFAULT_SELECTED?.[printKind] || DEFAULT_SELECTED.invoice;
    const tpl = list.find((t) => t.id === id) || list[0] || INVOICE_TEMPLATES[0];
    return hexToRgb(tpl?.accent);
  } catch {
    return [29, 78, 216];
  }
};

/* Line item field names differ between documents. Support all ERP shapes. */
const getItems = (inv) => {
  if (Array.isArray(inv.items) && inv.items.length) return inv.items;
  if (Array.isArray(inv.allocations) && inv.allocations.length) return inv.allocations;
  if (Array.isArray(inv.lines) && inv.lines.length) return inv.lines;
  return inv.lineItems || inv.products || [];
};

const itemName = (it) =>
  it.productName ||
  it.name ||
  (it.ledgerName && it.description ? `${it.ledgerName} - ${it.description}` : "") ||
  it.description ||
  it.ledgerName ||
  (it.invoiceNumber ? `Against Invoice ${it.invoiceNumber}` : "") ||
  (it.billNumber
    ? `Against Bill ${it.billNumber}${it.supplierInvoiceNumber ? ` (${it.supplierInvoiceNumber})` : ""}`
    : "") ||
  it.itemName ||
  "";
const itemQty = (it) => Number(it.quantity ?? it.qty ?? it.receivedQty ?? 1);
const itemRate = (it) => {
  const paise =
    it.unitRatePaise ??
    it.ratePaise ??
    it.unitPricePaise ??
    it.pricePaise ??
    it.sellingPricePaise ??
    it.estimatedUnitRatePaise ??
    it.taxablePaise ??
    it.amountPaise;
  if (paise !== undefined && paise !== null && paise !== "") {
    return Number(paise);
  }
  const rupees = it.unitRate ?? it.rate ?? it.unitPrice ?? it.price;
  if (rupees !== undefined && rupees !== null && rupees !== "") {
    return Math.round(Number(rupees) * 100);
  }
  return 0;
};
const itemAmount = (it) => {
  const paise =
    it.taxableAmountPaise ??
    it.taxablePaise ??
    it.lineTotalPaise ??
    it.totalAmountPaise ??
    it.totalPaise ??
    it.amountPaise;
  if (paise !== undefined && paise !== null && paise !== "") {
    return Number(paise);
  }
  const rupees = it.taxableAmount ?? it.amount ?? it.totalAmount ?? it.total;
  if (rupees !== undefined && rupees !== null && rupees !== "") {
    return Math.round(Number(rupees) * 100);
  }
  return Math.round(itemQty(it) * itemRate(it));
};

const inferDocKind = (inv = {}, explicitDocType = "") => {
  if (explicitDocType) return explicitDocType;
  if (inv.paymentNumber) return "supplierPayment";
  if (inv.receiptNumber && (inv.customerId || inv.receiptLedgerId || inv.receiptMethod || inv.allocations)) {
    return "customerReceipt";
  }
  if (inv.receiptNumber || inv.grnNumber) return "goodsReceipt";
  if (inv.noteNumber || inv.noteType === "CREDIT_NOTE" || inv.noteType === "DEBIT_NOTE") {
    return "accountingNote";
  }
  if (inv.expenseNumber) return "expense";
  if (inv.deliveryNoteNumber) return "delivery";
  if (inv.billNumber) return "purchaseBill";
  if (inv.invoiceNumber) return "invoice";
  if (inv.orderNumber && (inv.supplierId || inv.supplierName)) return "purchaseOrder";
  if (inv.orderNumber) return "salesOrder";
  if (inv.quotationNumber && (inv.supplierId || inv.supplierName)) return "supplierQuotation";
  if (inv.quotationNumber) return "salesQuotation";
  if (inv.returnNumber && (inv.supplierId || inv.supplierName)) return "purchaseReturn";
  if (inv.returnNumber || inv.salesReturnNumber) return "salesReturn";
  if (inv.requisitionNumber) return "purchaseRequisition";
  if (inv.rfqNumber) return "purchaseRfq";
  return "";
};

const loadFullDocumentForPdf = async (row, explicitDocType = "") => {
  const docKind = inferDocKind(row, explicitDocType);
  if (docKind === "purchaseBill" && row.billNumber) return loadPurchaseBill(row.billNumber);
  if (docKind === "invoice" && row.invoiceNumber) return loadInvoice(row.invoiceNumber);
  if (docKind === "supplierPayment" && row.paymentNumber) {
    const res = await api.supplierPayments.getByNumber(row.paymentNumber);
    return res?.data?.payment || res?.data?.data || res?.data;
  }
  if (docKind === "customerReceipt" && row.receiptNumber) {
    const res = await api.customerReceipts.getByNumber(row.receiptNumber);
    return res?.data?.receipt || res?.data?.data || res?.data;
  }
  if (docKind === "accountingNote" && row._id) {
    const res = await noteApi.getById(row._id);
    return res?.data?.note || res?.data?.data || res?.data;
  }
  if (docKind === "expense" && row.expenseNumber) {
    const res = await expenseApi.getByNumber(row.expenseNumber);
    return res?.data?.data || res?.data?.expense || res?.data;
  }
  if (docKind === "delivery" && row.deliveryNoteNumber) {
    const res = await api.deliveryNote.getByNumber(row.deliveryNoteNumber);
    return res?.data?.data || res?.data?.deliveryNote || res?.data;
  }
  if (docKind === "salesOrder" && row.orderNumber) {
    const res = await api.salesOrder.getOrder(row.orderNumber);
    return res?.data?.data || res?.data?.order || res?.data;
  }
  if (docKind === "salesQuotation" && row._id) {
    const res = await api.salesQuotations.getById(row._id);
    return res?.data?.data || res?.data?.quotation || res?.data;
  }
  if (docKind === "salesReturn" && (row.returnNumber || row.salesReturnNumber)) {
    const res = await api.salesReturn.getByNumber(row.returnNumber || row.salesReturnNumber);
    return res?.data?.salesReturn || res?.data?.data || res?.data;
  }
  if (docKind === "purchaseReturn" && row.returnNumber) {
    const res = await api.purchaseReturn.getByNumber(row.returnNumber);
    return res?.data?.purchaseReturn || res?.data?.data || res?.data;
  }
  if (docKind === "goodsReceipt" && (row.receiptNumber || row.grnNumber)) {
    const res = await api.goodsReceipt.getByNumber(row.receiptNumber || row.grnNumber);
    return res?.data?.goodsReceipt || res?.data?.data || res?.data;
  }
  if (docKind === "purchaseOrder" && row.orderNumber) {
    const res = await api.purchaseOrder.getByNumber(row.orderNumber);
    return res?.data?.data || res?.data?.order || res?.data;
  }
  if (docKind === "purchaseRequisition" && row.requisitionNumber) {
    const res = await api.purchaseRequisition.getByNumber(row.requisitionNumber);
    return res?.data?.data || res?.data;
  }
  if (docKind === "purchaseRfq" && row.rfqNumber) {
    const res = await api.purchaseRfq.getByNumber(row.rfqNumber);
    return res?.data?.data || res?.data;
  }
  if (docKind === "supplierQuotation" && row.quotationNumber) {
    const res = await api.supplierQuotation.getByNumber(row.quotationNumber);
    return res?.data?.data || res?.data;
  }
  return null;
};

/* ------------------------------------------------------------------ */
/* Helpers (jsPDF's built-in fonts cannot draw the rupee sign)          */
/* ------------------------------------------------------------------ */

const rs = (paise) =>
  `Rs. ${((Number(paise) || 0) / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const dt = (value) => {
  if (!value) return "N/A";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "N/A"
    : d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

/* ------------------------------------------------------------------ */
/* Load the full invoice                                                */
/* ------------------------------------------------------------------ */

const loadInvoice = async (invoiceNumber) => {
  const response = await salesInvoiceApi.getByNumber(invoiceNumber);
  const body = response?.data;

  const invoice =
    body?.invoice ||
    body?.data?.invoice ||
    (body?.data?.invoiceNumber ? body.data : null) ||
    (body?.invoiceNumber ? body : null);

  if (!invoice || invoice.invoiceNumber !== invoiceNumber) {
    throw new Error("Unable to load the invoice for the PDF.");
  }

  return invoice;
};

const loadPurchaseBill = async (billNumber) => {
  const response = await purchaseBillApi.getByNumber(billNumber);
  const body = response?.data;
  const bill =
    body?.bill ||
    body?.data?.bill ||
    (body?.data?.billNumber ? body.data : null) ||
    (body?.billNumber ? body : null);

  if (!bill) {
    throw new Error("Unable to load the purchase bill for the PDF.");
  }

  return bill;
};

/* ------------------------------------------------------------------ */
/* Build the PDF                                                        */
/* ------------------------------------------------------------------ */

export const buildInvoicePdf = (inv, explicitDocType = "") => {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;
  const right = pageWidth - margin;

  const isPurchase = Boolean(inv.billNumber) || Boolean(inv.supplierInvoiceNumber);
  const isDebitNote = Boolean(inv.debitNoteNumber) || (Boolean(inv.returnNumber) && Boolean(inv.supplierName || inv.supplier));
  const isCreditNote = Boolean(inv.creditNoteNumber) || (Boolean(inv.returnNumber) && Boolean(inv.customerName || inv.customer));
  const isGRN = Boolean(inv.grnNumber) || (Boolean(inv.receiptNumber) && !inv.customerId && !inv.allocations);
  const isCustReceipt = explicitDocType === "customerReceipt" || (Boolean(inv.receiptNumber) && Boolean(inv.customerId || inv.allocations));

  const docTitle =
    inv.noteType === "CREDIT_NOTE"
      ? "CREDIT NOTE"
      : inv.noteType === "DEBIT_NOTE"
        ? "DEBIT NOTE"
        : DOC_TITLE_BY_TYPE[explicitDocType] ||
          (isPurchase
            ? "PURCHASE BILL"
            : isDebitNote
              ? "DEBIT NOTE"
              : isCreditNote
                ? "CREDIT NOTE"
                : isCustReceipt
                  ? "PAYMENT RECEIPT"
                  : isGRN
                    ? "GOODS RECEIPT NOTE"
                    : "TAX INVOICE");

  const docNo =
    inv.invoiceNumber ||
    inv.billNumber ||
    inv.deliveryNoteNumber ||
    inv.orderNumber ||
    inv.quotationNumber ||
    inv.debitNoteNumber ||
    inv.creditNoteNumber ||
    inv.returnNumber ||
    inv.grnNumber ||
    inv.receiptNumber ||
    inv.paymentNumber ||
    inv.noteNumber ||
    inv.expenseNumber ||
    inv.rfqNumber ||
    inv.requisitionNumber ||
    "N/A";

  const docDate =
    inv.invoiceDate ||
    inv.billDate ||
    inv.deliveryDate ||
    inv.orderDate ||
    inv.quotationDate ||
    inv.returnDate ||
    inv.creditNoteDate ||
    inv.debitNoteDate ||
    inv.receiptDate ||
    inv.paymentDate ||
    inv.noteDate ||
    inv.expenseDate ||
    inv.rfqDate ||
    inv.requisitionDate ||
    inv.date ||
    inv.createdAt;

  const co = resolveCompanyProfile();
  const accentRgb = getSelectedAccent(explicitDocType || "invoice");
  const companyDisplay = co.name || "Your Company";

  /* Header */
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(...accentRgb);
  doc.text(companyDisplay, margin, 48);

  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text(docTitle, right, 48, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const coSub = [
    co.address ? String(co.address).replace(/\n/g, ", ") : "",
    [co.phone ? `Ph: ${co.phone}` : "", co.email || ""].filter(Boolean).join(" | "),
    co.gstin ? `GSTIN: ${co.gstin}` : "",
  ].filter(Boolean);
  if (coSub.length) {
    doc.text(doc.splitTextToSize(coSub.join("\n"), 300), margin, 62);
  }

  const headerLineY = 66 + coSub.length * 10;
  doc.setDrawColor(...accentRgb);
  doc.setLineWidth(1);
  doc.line(margin, headerLineY, right, headerLineY);

  /* Document meta */
  const metaStartY = headerLineY + 16;
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "normal");
  doc.text(`Doc No: ${docNo}`, right, metaStartY, { align: "right" });
  doc.text(`Date: ${dt(docDate)}`, right, metaStartY + 14, { align: "right" });
  if (inv.dueDate) {
    doc.text(`Due Date: ${dt(inv.dueDate)}`, right, metaStartY + 28, { align: "right" });
  }
  if (inv.paymentTerms) {
    doc.text(`Terms: ${inv.paymentTerms}`, right, metaStartY + 42, { align: "right" });
  }

  /* Party details */
  const partyLabel =
    isPurchase || isGRN || isDebitNote || explicitDocType === "purchaseOrder" || explicitDocType === "supplierPayment" || explicitDocType === "supplierQuotation"
      ? "Supplier"
      : explicitDocType === "expense"
        ? "Payee / Supplier"
        : "Bill To";
  doc.setFont("helvetica", "bold");
  doc.text(partyLabel, margin, metaStartY);
  doc.setFont("helvetica", "normal");

  const partyName =
    inv.customerName ||
    inv.supplierName ||
    inv.partyName ||
    inv.payeeName ||
    inv.ledgerName ||
    inv.department ||
    inv.supplier?.supplierName ||
    inv.customer?.customerName ||
    "";
  const partyCode = inv.customerCode || inv.supplierCode || inv.supplier?.supplierCode || "";
  const partyGst = inv.customerGstNo || inv.supplierGstNo || inv.partyGstin || inv.gstNo || inv.gstin || inv.supplier?.gstNo || "";
  const partyAddress =
    inv.billingAddress ||
    inv.shippingAddress ||
    inv.supplierAddress ||
    inv.deliveryAddress ||
    inv.supplier?.billingAddress ||
    "";

  const billTo = [
    partyName,
    partyCode ? `Code: ${partyCode}` : "",
    partyGst ? `GSTIN: ${partyGst}` : "",
    ...(partyAddress ? doc.splitTextToSize(String(partyAddress), 240) : []),
  ].filter(Boolean);

  doc.text(billTo, margin, metaStartY + 14);

  /* Items / Allocations */
  const docKind = inferDocKind(inv, explicitDocType);
  const allocations = Array.isArray(inv.allocations) ? inv.allocations : [];
  const items = getItems(inv);
  const startY = metaStartY + 62 + Math.max(0, billTo.length - 4) * 12;

  if (allocations.length > 0 || docKind === "supplierPayment" || docKind === "customerReceipt") {
    const isSupPayment = docKind === "supplierPayment";
    autoTable(doc, {
      startY,
      margin: { left: margin, right: margin },
      head: [
        isSupPayment
          ? ["#", "Purchase Bill No.", "Supplier Inv. No.", "Allocated Amount"]
          : ["#", "Sales Invoice No.", "Reference", "Allocated Amount"],
      ],
      body: allocations.length
        ? allocations.map((a, i) => [
            i + 1,
            a.billNumber || a.invoiceNumber || "-",
            isSupPayment ? a.supplierInvoiceNumber || "-" : inv.referenceNumber || "-",
            rs(a.amountPaise || 0),
          ])
        : [[
            1,
            isSupPayment
              ? "On-Account / Advance Supplier Payment"
              : "On-Account / Advance Customer Receipt",
            inv.referenceNumber || "-",
            rs(inv.amountPaise ?? inv.totalAmountPaise ?? 0),
          ]],
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: accentRgb },
      columnStyles: {
        0: { cellWidth: 28 },
        3: { halign: "right", cellWidth: 110 },
      },
    });
  } else {
    autoTable(doc, {
      startY,
      margin: { left: margin, right: margin },
      head: [["#", "Item", "HSN/SAC", "Qty", "Rate", "Tax %", "Amount"]],
      body: items.length
        ? items.map((it, i) => [
            i + 1,
            itemName(it),
            it.hsnSacCode || it.hsnSac || it.hsnCode || it.hsn || "-",
            `${itemQty(it)} ${it.unit || ""}`.trim(),
            rs(itemRate(it)),
            `${Number(it.gstRate ?? it.gstPercent ?? it.taxPercent ?? 0)}%`,
            rs(itemAmount(it)),
          ])
        : [["", `${docTitle} amount`, "-", "1", rs(inv.taxableAmountPaise ?? inv.amountPaise ?? inv.totalAmountPaise ?? 0), "-", rs(inv.taxableAmountPaise ?? inv.amountPaise ?? inv.totalAmountPaise ?? 0)]],
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: accentRgb },
      columnStyles: {
        0: { cellWidth: 24 },
        2: { cellWidth: 58 },
        3: { halign: "right", cellWidth: 48 },
        4: { halign: "right", cellWidth: 78 },
        5: { halign: "right", cellWidth: 42 },
        6: { halign: "right", cellWidth: 85 },
      },
    });
  }

  /* Totals */
  const taxableSum = inv.taxableAmountPaise ?? inv.totalTaxablePaise ?? inv.taxableTotalPaise ?? 0;
  const cgstSum = inv.cgstAmountPaise ?? inv.totalCgstPaise ?? 0;
  const sgstSum = inv.sgstAmountPaise ?? inv.totalSgstPaise ?? 0;
  const igstSum = inv.igstAmountPaise ?? inv.totalIgstPaise ?? 0;
  const grandTotal = inv.totalAmountPaise ?? inv.amountPaise ?? taxableSum;

  const totals = [];
  if (Number(inv.discountAmountPaise) > 0) totals.push(["Discount", `- ${rs(inv.discountAmountPaise)}`]);
  if (Number(taxableSum) > 0) totals.push(["Taxable Amount", rs(taxableSum)]);
  if (Number(cgstSum) > 0) totals.push(["CGST", rs(cgstSum)]);
  if (Number(sgstSum) > 0) totals.push(["SGST", rs(sgstSum)]);
  if (Number(igstSum) > 0) totals.push(["IGST", rs(igstSum)]);
  if (Number(inv.taxTotalPaise) > 0 && !cgstSum && !sgstSum && !igstSum) {
    totals.push(["GST", rs(inv.taxTotalPaise)]);
  }
  totals.push(["Total", rs(grandTotal)]);

  if (["invoice", "purchaseBill", ""].includes(explicitDocType) && inv.status === "POSTED" && inv.paidAmountPaise !== undefined) {
    totals.push(["Paid", rs(inv.paidAmountPaise)]);
    totals.push(["Balance Due", rs(inv.outstandingAmountPaise)]);
  }

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 14,
    margin: { left: pageWidth - margin - 240, right: margin },
    body: totals,
    theme: "plain",
    styles: { fontSize: 10, cellPadding: 4 },
    columnStyles: { 1: { halign: "right" } },
    didParseCell: (data) => {
      const label = totals[data.row.index][0];
      if (label === "Total" || label === "Balance Due") {
        data.cell.styles.fontStyle = "bold";
      }
    },
  });

  /* Notes and footer */
  let y = doc.lastAutoTable.finalY + 28;

  if (inv.notes) {
    doc.setFont("helvetica", "bold");
    doc.text("Notes", margin, y);
    doc.setFont("helvetica", "normal");
    doc.text(doc.splitTextToSize(String(inv.notes), pageWidth - margin * 2), margin, y + 14);
    y += 40;
  }

  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text("Thank you for your business.", margin, y + 10);
  doc.text("This is a computer-generated invoice.", margin, y + 24);

  return doc.output("blob");
};

export const createInvoicePdf = async (docOrNumber, explicitDocType = "") => {
  if (docOrNumber && typeof docOrNumber === "object") {
    const hasDetails =
      (Array.isArray(docOrNumber.items) && docOrNumber.items.length > 0) ||
      (Array.isArray(docOrNumber.allocations) && docOrNumber.allocations.length > 0) ||
      (Array.isArray(docOrNumber.lines) && docOrNumber.lines.length > 0);
    if (hasDetails) {
      return buildInvoicePdf(docOrNumber, explicitDocType);
    }
    try {
      const full = await loadFullDocumentForPdf(docOrNumber, explicitDocType);
      if (full && typeof full === "object") {
        return buildInvoicePdf(full, inferDocKind(full, explicitDocType));
      }
    } catch {
      /* fallback to row data */
    }
    return buildInvoicePdf(docOrNumber, inferDocKind(docOrNumber, explicitDocType));
  }

  try {
    const invoice = await loadInvoice(docOrNumber);
    return buildInvoicePdf(invoice, "invoice");
  } catch {
    const bill = await loadPurchaseBill(docOrNumber);
    return buildInvoicePdf(bill, "purchaseBill");
  }
};

/* ------------------------------------------------------------------ */
/* Share / download                                                     */
/* ------------------------------------------------------------------ */

const blobToBase64 = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(new Error("Unable to read the PDF."));
    reader.readAsDataURL(blob);
  });

export const openPdfInBrowser = (blob, fileName = "invoice.pdf") => {
  const file = new Blob([blob], { type: "application/pdf" });
  const url = URL.createObjectURL(file);
  const win = window.open(url, "_blank");
  if (!win) {
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
};

export const downloadBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};

const abortError = () => {
  const error = new Error("Sharing cancelled.");
  error.name = "AbortError";
  return error;
};

/* Returns "shared" or "opened". Throws AbortError if the user cancels. */
export const shareInvoiceFile = async ({ blob, fileName, text, title }) => {
  /* Capacitor (Android / iOS): native share sheet with the real file */
  if (Capacitor.isNativePlatform()) {
    const written = await Filesystem.writeFile({
      path: fileName,
      data: await blobToBase64(blob),
      directory: Directory.Cache,
    });

    try {
      await Share.share({
        title: title || fileName,
        text,
        files: [written.uri],
        dialogTitle: title || "Send document",
      });
      return "shared";
    } catch (error) {
      if (/cancel/i.test(String(error?.message))) throw abortError();
      throw error;
    }
  }

  /* Mobile browsers and some desktop browsers: Web Share with a file */
  const file = new File([blob], fileName, { type: "application/pdf" });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text, title });
      return "shared";
    } catch (error) {
      if (error?.name === "AbortError") throw abortError();
      throw error;
    }
  }

  /* Fallback: open in browser tab directly without prompting to download */
  openPdfInBrowser(blob, fileName);
  return "opened";
};