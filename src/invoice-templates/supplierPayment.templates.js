/* =====================================================================
   SUPPLIER PAYMENT VOUCHER TEMPLATES
   14 distinct remittance advice and accounting voucher designs.
   ===================================================================== */

export const SUPPLIER_PAYMENT_DEFAULT = "sp01";

export const SUPPLIER_PAYMENT_TEMPLATES = [
  { id: "sp01", group: "Classic", name: "Treasury Crimson Voucher", layout: "boxed", table: "grid", accent: "#b91c1c", font: "sans", radius: 0, title: "PAYMENT VOUCHER" },
  { id: "sp02", group: "Classic", name: "Charcoal Audit Ledger", layout: "classic", table: "grid", accent: "#111827", font: "serif", title: "SUPPLIER PAYMENT VOUCHER" },
  { id: "sp03", group: "Classic", name: "Centered Remittance Advice", layout: "centered", table: "soft", accent: "#1e40af", font: "sans", title: "REMITTANCE ADVICE" },
  { id: "sp04", group: "Classic", name: "Minimalist Payment Note", layout: "minimal", table: "lines", accent: "#334155", font: "sans", title: "PAYMENT ADVICE" },

  { id: "sp05", group: "Modern", name: "Rose Corporate Banner", layout: "banner", table: "zebra", accent: "#be123c", font: "sans", title: "PAYMENT VOUCHER" },
  { id: "sp06", group: "Modern", name: "Steel Accounts Sidebar", layout: "sidebar", table: "soft", accent: "#334155", font: "sans", title: "SUPPLIER PAYMENT" },
  { id: "sp07", group: "Modern", name: "Burgundy Ribbon Slip", layout: "ribbon", table: "solid", accent: "#9f1239", font: "serif", title: "PAYMENT VOUCHER" },
  { id: "sp08", group: "Modern", name: "Split Navy Remittance", layout: "split", table: "solid", accent: "#1e3a8a", font: "sans", title: "REMITTANCE ADVICE" },

  { id: "sp09", group: "Designer", name: "Remittance Card Ruby", layout: "x-card", table: "lines", accent: "#be123c", font: "rounded", title: "PAYMENT ADVICE" },
  { id: "sp10", group: "Designer", name: "Aurora Obsidian Panel", layout: "x-aurora", table: "lines", accent: "#9f1239", font: "sans", title: "PAYMENT VOUCHER" },
  { id: "sp11", group: "Designer", name: "Executive Burgundy Band", layout: "x-exec", table: "zebra", accent: "#b91c1c", font: "sans", title: "REMITTANCE" },
  { id: "sp12", group: "Designer", name: "Prism Slate Payment", layout: "x-prism", table: "zebra", accent: "#475569", font: "rounded", title: "PAYMENT VOUCHER" },

  { id: "sp13", group: "A5 & Print", name: "A5 Bank Voucher", layout: "boxed", table: "grid", paper: "A5", accent: "#b91c1c", font: "sans", density: "compact", title: "PAYMENT VOUCHER (A5)" },
  { id: "sp14", group: "Thermal", name: "Thermal 80mm Payout Slip", layout: "thermal", table: "lines", paper: "T80", accent: "#000000", font: "mono", density: "compact", title: "PAYOUT SLIP" },
];
