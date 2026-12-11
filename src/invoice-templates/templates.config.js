/* =====================================================================
   SINGLE SOURCE OF TRUTH — every adjustable key lives in this file.

   Layouts:
     Existing:
       classic | banner | centered | sidebar | minimal | boxed |
       gst | ribbon | split | thermal

     Designer (rendered by designs.jsx):
       x-aurora | x-exec | x-card | x-editorial | x-prism

   Paper:
     A4 | A5 | A4L | T80 | T58

   Table:
     grid | lines | zebra | solid | soft
   ===================================================================== */

import { DELIVERY_TEMPLATES, DELIVERY_DEFAULT } from "./deliveryNote.templates";
import { PURCHASE_BILL_TEMPLATES, PURCHASE_BILL_DEFAULT } from "./purchaseBill.templates";
import { PURCHASE_RETURN_TEMPLATES, PURCHASE_RETURN_DEFAULT } from "./purchaseReturn.templates";
import { SALES_RETURN_TEMPLATES, SALES_RETURN_DEFAULT } from "./salesReturn.templates";
import { GOODS_RECEIPT_TEMPLATES, GOODS_RECEIPT_DEFAULT } from "./goodsReceipt.templates";
import { SALES_ORDER_TEMPLATES, SALES_ORDER_DEFAULT } from "./salesOrder.templates";
import { SALES_QUOTATION_TEMPLATES, SALES_QUOTATION_DEFAULT } from "./salesQuotation.templates";
import { PURCHASE_ORDER_TEMPLATES, PURCHASE_ORDER_DEFAULT } from "./purchaseOrder.templates";
import { CUSTOMER_RECEIPT_TEMPLATES, CUSTOMER_RECEIPT_DEFAULT } from "./customerReceipt.templates";
import { SUPPLIER_PAYMENT_TEMPLATES, SUPPLIER_PAYMENT_DEFAULT } from "./supplierPayment.templates";
import { ACCOUNTING_NOTE_TEMPLATES, ACCOUNTING_NOTE_DEFAULT } from "./accountingNote.templates";
import { EXPENSE_TEMPLATES, EXPENSE_DEFAULT } from "./expense.templates";
import { PURCHASE_REQUISITION_TEMPLATES, PURCHASE_REQUISITION_DEFAULT } from "./purchaseRequisition.templates";
import { PURCHASE_RFQ_TEMPLATES, PURCHASE_RFQ_DEFAULT } from "./purchaseRfq.templates";
import { SUPPLIER_QUOTATION_TEMPLATES, SUPPLIER_QUOTATION_DEFAULT } from "./supplierQuotation.templates";

export {
  DELIVERY_TEMPLATES,
  DELIVERY_DEFAULT,
  PURCHASE_BILL_TEMPLATES,
  PURCHASE_BILL_DEFAULT,
  PURCHASE_RETURN_TEMPLATES,
  PURCHASE_RETURN_DEFAULT,
  SALES_RETURN_TEMPLATES,
  SALES_RETURN_DEFAULT,
  GOODS_RECEIPT_TEMPLATES,
  GOODS_RECEIPT_DEFAULT,
  SALES_ORDER_TEMPLATES,
  SALES_ORDER_DEFAULT,
  SALES_QUOTATION_TEMPLATES,
  SALES_QUOTATION_DEFAULT,
  PURCHASE_ORDER_TEMPLATES,
  PURCHASE_ORDER_DEFAULT,
  CUSTOMER_RECEIPT_TEMPLATES,
  CUSTOMER_RECEIPT_DEFAULT,
  SUPPLIER_PAYMENT_TEMPLATES,
  SUPPLIER_PAYMENT_DEFAULT,
  ACCOUNTING_NOTE_TEMPLATES,
  ACCOUNTING_NOTE_DEFAULT,
  EXPENSE_TEMPLATES,
  EXPENSE_DEFAULT,
  PURCHASE_REQUISITION_TEMPLATES,
  PURCHASE_REQUISITION_DEFAULT,
  PURCHASE_RFQ_TEMPLATES,
  PURCHASE_RFQ_DEFAULT,
  SUPPLIER_QUOTATION_TEMPLATES,
  SUPPLIER_QUOTATION_DEFAULT,
};

const env = import.meta.env ?? {};

/* Company priority in InvoiceTemplate:
   company prop > tenantCompany > these environment defaults */
export const COMPANY = {
  name: env.VITE_COMPANY_NAME || 'Your Company Name',
  logo: env.VITE_COMPANY_LOGO || '',
  tagline: env.VITE_COMPANY_TAGLINE || '',
  address: env.VITE_COMPANY_ADDRESS || 'Business address line',
  phone: env.VITE_COMPANY_PHONE || '',
  email: env.VITE_COMPANY_EMAIL || '',
  gstin: env.VITE_COMPANY_GSTIN || '',
  pan: env.VITE_COMPANY_PAN || '',
  state: env.VITE_COMPANY_STATE || '',
  upi: env.VITE_COMPANY_UPI || '',
  bank: {
    name: env.VITE_BANK_NAME || '',
    accountNo: env.VITE_BANK_ACCOUNT || '',
    ifsc: env.VITE_BANK_IFSC || '',
    branch: env.VITE_BANK_BRANCH || '',
  },
  terms: (
    env.VITE_COMPANY_TERMS ||
    '1. Goods once sold will not be taken back.\n2. Subject to local jurisdiction.'
  ).replace(/\\n/g, '\n'),
};

export const LABELS = {
  invoiceTitle: 'TAX INVOICE',
  ewayTitle: 'E-WAY BILL',
  billTo: 'Bill to',
  shipTo: 'Ship to',
  details: 'Invoice details',
  invoiceNo: 'Invoice no.',
  date: 'Date',
  dueDate: 'Due date',
  paymentTerms: 'Payment terms',
  gstin: 'GSTIN',
  sno: '#',
  item: 'Item',
  hsn: 'HSN/SAC',
  qty: 'Qty',
  rate: 'Rate',
  taxPercent: 'Tax',
  amount: 'Amount',
  subTotal: 'Sub total',
  discount: 'Discount',
  taxable: 'Taxable amount',
  total: 'Total',
  paid: 'Paid',
  balance: 'Balance due',
  inWords: 'Amount in words',
  bank: 'Bank details',
  upi: 'UPI',
  notes: 'Notes',
  terms: 'Terms & conditions',
  signatory: 'Authorised signatory',
  receiver: 'Receiver’s signature',
  forCompany: 'For',
  defaultItemName: 'Goods / services as per invoice',
  copyLine: 'Original for recipient',
  paidStamp: 'PAID',
  taxableValue: 'Taxable value',
  totalTax: 'Total tax',
  taxSummary: 'Tax summary',
  scanToPay: 'Scan to pay (UPI)',
  thankYou: 'Thank you! Visit again.',
};

export const FONTS = {
  sans: 'Inter, "Segoe UI", Roboto, Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  rounded: '"Trebuchet MS", "Segoe UI", Verdana, sans-serif',
  mono: '"Courier New", Courier, monospace',
};

/* Paper dimensions in millimetres. */
export const PAPERS = {
  A4: { w: 210, h: 297 },
  A5: { w: 148, h: 210 },
  A4L: { w: 297, h: 210 },
  T80: { w: 80, h: 200 },
  T58: { w: 58, h: 180 },
};

export const DENSITY = {
  compact: { fs: 11, pad: 4 },
  normal: { fs: 12.5, pad: 6 },
  roomy: { fs: 13.5, pad: 9 },
};

export const DEFAULTS = {
  layout: 'classic',
  table: 'grid',
  accent: '#1d4ed8',
  font: 'sans',
  paper: 'A4',
  density: 'normal',
  radius: 6,
  show: {
    logo: true,
    shipTo: true,
    hsn: true,
    qty: true,
    rate: true,
    taxPercent: true,
    amountInWords: true,
    bank: true,
    upi: true,
    notes: true,
    terms: true,
    signature: true,
    paidStamp: true,
    status: true,
    qr: true,
    hsnSummary: false,
  },
};

export const DEFAULT_SELECTED = {
  invoice: "inv01",
  eway: "ew01",
  delivery: DELIVERY_DEFAULT || "dn01",
  purchaseBill: PURCHASE_BILL_DEFAULT || "pb01",
  purchaseReturn: PURCHASE_RETURN_DEFAULT || "pr01",
  salesReturn: SALES_RETURN_DEFAULT || "sr01",
  goodsReceipt: GOODS_RECEIPT_DEFAULT || "gr01",
  salesOrder: SALES_ORDER_DEFAULT || "so01",
  salesQuotation: SALES_QUOTATION_DEFAULT || "sq01",
  purchaseOrder: PURCHASE_ORDER_DEFAULT || "po01",
  customerReceipt: CUSTOMER_RECEIPT_DEFAULT || "cr01",
  supplierPayment: SUPPLIER_PAYMENT_DEFAULT || "sp01",
  accountingNote: ACCOUNTING_NOTE_DEFAULT || "cn01",
  expense: EXPENSE_DEFAULT || "exp01",
  purchaseRequisition: PURCHASE_REQUISITION_DEFAULT || "prq01",
  purchaseRfq: PURCHASE_RFQ_DEFAULT || "rfq01",
  supplierQuotation: SUPPLIER_QUOTATION_DEFAULT || "supq01",
};

export const STORAGE_KEY = 'billing.selectedTemplates';

export const INVOICE_TEMPLATES = [
  // ---- Classic & minimal ----
  {
    id: 'inv01',
    group: 'Classic',
    name: 'Classic Blue',
    layout: 'classic',
    table: 'grid',
    accent: '#1d4ed8',
    font: 'sans',
  },
  {
    id: 'inv02',
    group: 'Classic',
    name: 'Classic Ink',
    layout: 'classic',
    table: 'lines',
    accent: '#111827',
    font: 'serif',
  },
  {
    id: 'inv03',
    group: 'Classic',
    name: 'Teal Centered',
    layout: 'centered',
    table: 'soft',
    accent: '#0f766e',
    font: 'sans',
  },
  {
    id: 'inv04',
    group: 'Classic',
    name: 'Gold Centered',
    layout: 'centered',
    table: 'lines',
    accent: '#b45309',
    font: 'serif',
  },
  {
    id: 'inv05',
    group: 'Classic',
    name: 'Slate Minimal',
    layout: 'minimal',
    table: 'lines',
    accent: '#334155',
    font: 'sans',
  },
  {
    id: 'inv06',
    group: 'Classic',
    name: 'Violet Minimal',
    layout: 'minimal',
    table: 'soft',
    accent: '#6d28d9',
    font: 'rounded',
  },

  // ---- GST standard ----
  {
    id: 'inv07',
    group: 'GST Standard',
    name: 'GST Black',
    layout: 'gst',
    table: 'grid',
    accent: '#111827',
    font: 'sans',
    radius: 0,
    show: { hsnSummary: true },
  },
  {
    id: 'inv08',
    group: 'GST Standard',
    name: 'GST Blue',
    layout: 'gst',
    table: 'grid',
    accent: '#1d4ed8',
    font: 'sans',
    radius: 0,
    show: { hsnSummary: true },
  },
  {
    id: 'inv09',
    group: 'GST Standard',
    name: 'GST Green',
    layout: 'gst',
    table: 'grid',
    accent: '#15803d',
    font: 'sans',
    radius: 0,
    show: { hsnSummary: true },
  },
  {
    id: 'inv10',
    group: 'GST Standard',
    name: 'GST Maroon',
    layout: 'gst',
    table: 'grid',
    accent: '#9f1239',
    font: 'serif',
    radius: 0,
    show: { hsnSummary: true },
  },
  {
    id: 'inv11',
    group: 'GST Standard',
    name: 'GST Teal',
    layout: 'gst',
    table: 'grid',
    accent: '#0f766e',
    font: 'rounded',
    radius: 0,
    show: { hsnSummary: true },
  },
  {
    id: 'inv12',
    group: 'GST Standard',
    name: 'GST Orange',
    layout: 'gst',
    table: 'grid',
    accent: '#c2410c',
    font: 'sans',
    radius: 0,
    show: { hsnSummary: true },
  },
  {
    id: 'inv13',
    group: 'GST Standard',
    name: 'GST Compact',
    layout: 'gst',
    table: 'grid',
    accent: '#1f2937',
    font: 'sans',
    radius: 0,
    density: 'compact',
    show: { hsnSummary: true },
  },
  {
    id: 'inv14',
    group: 'GST Standard',
    name: 'GST Purple',
    layout: 'gst',
    table: 'grid',
    accent: '#6d28d9',
    font: 'sans',
    radius: 0,
    show: { hsnSummary: true },
  },

  // ---- Modern ----
  {
    id: 'inv15',
    group: 'Modern',
    name: 'Indigo Banner',
    layout: 'banner',
    table: 'solid',
    accent: '#4338ca',
    font: 'sans',
  },
  {
    id: 'inv16',
    group: 'Modern',
    name: 'Emerald Banner',
    layout: 'banner',
    table: 'zebra',
    accent: '#047857',
    font: 'sans',
  },
  {
    id: 'inv17',
    group: 'Modern',
    name: 'Orange Ribbon',
    layout: 'ribbon',
    table: 'solid',
    accent: '#ea580c',
    font: 'sans',
  },
  {
    id: 'inv18',
    group: 'Modern',
    name: 'Purple Ribbon',
    layout: 'ribbon',
    table: 'zebra',
    accent: '#7e22ce',
    font: 'rounded',
  },
  {
    id: 'inv19',
    group: 'Modern',
    name: 'Rose Split',
    layout: 'split',
    table: 'solid',
    accent: '#e11d48',
    font: 'sans',
  },
  {
    id: 'inv20',
    group: 'Modern',
    name: 'Slate Split',
    layout: 'split',
    table: 'soft',
    accent: '#475569',
    font: 'sans',
  },
  {
    id: 'inv21',
    group: 'Modern',
    name: 'Navy Sidebar',
    layout: 'sidebar',
    table: 'soft',
    accent: '#1e3a8a',
    font: 'rounded',
  },
  {
    id: 'inv22',
    group: 'Modern',
    name: 'Amber Sidebar',
    layout: 'sidebar',
    table: 'lines',
    accent: '#d97706',
    font: 'sans',
    density: 'roomy',
  },

  // ---- A5 ----
  {
    id: 'inv23',
    group: 'A5',
    name: 'A5 GST',
    layout: 'gst',
    table: 'grid',
    accent: '#1d4ed8',
    font: 'sans',
    radius: 0,
    paper: 'A5',
    density: 'compact',
    show: { shipTo: false },
  },
  {
    id: 'inv24',
    group: 'A5',
    name: 'A5 Modern',
    layout: 'banner',
    table: 'soft',
    accent: '#0369a1',
    font: 'sans',
    paper: 'A5',
    density: 'compact',
    show: { shipTo: false },
  },
  {
    id: 'inv25',
    group: 'A5',
    name: 'A5 Classic',
    layout: 'classic',
    table: 'lines',
    accent: '#111827',
    font: 'sans',
    paper: 'A5',
    density: 'compact',
    show: { shipTo: false },
  },

  // ---- Landscape A4 ----
  {
    id: 'inv26',
    group: 'Landscape',
    name: 'Landscape GST',
    layout: 'gst',
    table: 'grid',
    accent: '#111827',
    font: 'sans',
    radius: 0,
    paper: 'A4L',
    show: { hsnSummary: true },
  },
  {
    id: 'inv27',
    group: 'Landscape',
    name: 'Landscape Modern',
    layout: 'banner',
    table: 'zebra',
    accent: '#0891b2',
    font: 'sans',
    paper: 'A4L',
  },

  // ---- Thermal receipt ----
  {
    id: 'inv28',
    group: 'Thermal',
    name: 'Thermal 80mm',
    layout: 'thermal',
    table: 'lines',
    accent: '#000000',
    font: 'mono',
    paper: 'T80',
    density: 'compact',
  },
  {
    id: 'inv29',
    group: 'Thermal',
    name: 'Thermal 80mm Sans',
    layout: 'thermal',
    table: 'lines',
    accent: '#000000',
    font: 'sans',
    paper: 'T80',
    density: 'compact',
  },
  {
    id: 'inv30',
    group: 'Thermal',
    name: 'Thermal 58mm',
    layout: 'thermal',
    table: 'lines',
    accent: '#000000',
    font: 'mono',
    paper: 'T58',
    density: 'compact',
  },

  // ---- Designer: rendered by designs.jsx ----
  {
    id: 'inv31',
    group: 'Designer',
    name: 'Aurora Teal',
    layout: 'x-aurora',
    accent: '#0f766e',
    font: 'sans',
  },
  {
    id: 'inv32',
    group: 'Designer',
    name: 'Aurora Plum',
    layout: 'x-aurora',
    accent: '#7e22ce',
    font: 'rounded',
  },
  {
    id: 'inv33',
    group: 'Designer',
    name: 'Executive Navy',
    layout: 'x-exec',
    accent: '#1e3a8a',
    font: 'sans',
  },
  {
    id: 'inv34',
    group: 'Designer',
    name: 'Executive Emerald',
    layout: 'x-exec',
    accent: '#047857',
    font: 'sans',
  },
  {
    id: 'inv35',
    group: 'Designer',
    name: 'Receipt Card',
    layout: 'x-card',
    accent: '#4f46e5',
    font: 'rounded',
  },
  {
    id: 'inv36',
    group: 'Designer',
    name: 'Editorial Wine',
    layout: 'x-editorial',
    accent: '#9f1239',
    font: 'serif',
  },
  {
    id: 'inv37',
    group: 'Designer',
    name: 'Prism Orange',
    layout: 'x-prism',
    accent: '#ea580c',
    font: 'sans',
  },
  {
    id: 'inv38',
    group: 'Designer',
    name: 'Prism Indigo',
    layout: 'x-prism',
    accent: '#4338ca',
    font: 'rounded',
  },
];

export const EWAY_TEMPLATES = [
  {
    id: 'ew01',
    name: 'E-Way Classic',
    layout: 'classic',
    table: 'grid',
    accent: '#1d4ed8',
    font: 'sans',
  },
  {
    id: 'ew02',
    name: 'E-Way Banner',
    layout: 'banner',
    table: 'solid',
    accent: '#047857',
    font: 'sans',
  },
  {
    id: 'ew03',
    name: 'E-Way Boxed',
    layout: 'boxed',
    table: 'grid',
    accent: '#1f2937',
    font: 'sans',
    radius: 0,
  },
  {
    id: 'ew04',
    name: 'E-Way Minimal',
    layout: 'minimal',
    table: 'lines',
    accent: '#334155',
    font: 'sans',
  },
];