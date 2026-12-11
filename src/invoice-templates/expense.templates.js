/* =====================================================================
   EXPENSE VOUCHER TEMPLATES
   12 distinct templates for Expense Claims & Petty Cash Vouchers.
   ===================================================================== */

export const EXPENSE_DEFAULT = "exp01";

export const EXPENSE_TEMPLATES = [
  { id: "exp01", group: "Vouchers", name: "Amber Audit Voucher", layout: "boxed", table: "grid", accent: "#c2410c", font: "sans", radius: 0, title: "EXPENSE VOUCHER" },
  { id: "exp02", group: "Vouchers", name: "Petty Cash Classic", layout: "classic", table: "grid", accent: "#0f172a", font: "sans", title: "PETTY CASH / EXPENSE VOUCHER" },
  { id: "exp03", group: "Vouchers", name: "Minimalist Claim Sheet", layout: "minimal", table: "lines", accent: "#475569", font: "sans", title: "EXPENSE CLAIM" },
  { id: "exp04", group: "Vouchers", name: "Centered Expense Slip", layout: "centered", table: "soft", accent: "#b45309", font: "sans", title: "EXPENSE VOUCHER" },

  { id: "exp05", group: "Modern", name: "Tangerine Banner", layout: "banner", table: "zebra", accent: "#ea580c", font: "sans", title: "EXPENSE VOUCHER" },
  { id: "exp06", group: "Modern", name: "Copper Accounts Sidebar", layout: "sidebar", table: "lines", accent: "#c2410c", font: "rounded", title: "EXPENSE STATEMENT" },
  { id: "exp07", group: "Modern", name: "Terracotta Ribbon", layout: "ribbon", table: "solid", accent: "#9a3412", font: "sans", title: "EXPENSE VOUCHER" },

  { id: "exp08", group: "Designer", name: "Expense Summary Card", layout: "x-card", table: "lines", accent: "#c2410c", font: "rounded", title: "EXPENSE VOUCHER" },
  { id: "exp09", group: "Designer", name: "Aurora Copper Panel", layout: "x-aurora", table: "lines", accent: "#ea580c", font: "sans", title: "EXPENSE" },
  { id: "exp10", group: "Designer", name: "Executive Amber Band", layout: "x-exec", table: "zebra", accent: "#b45309", font: "sans", title: "EXPENSE VOUCHER" },

  { id: "exp11", group: "A5 & Thermal", name: "A5 Compact Expense Slip", layout: "boxed", table: "grid", paper: "A5", accent: "#c2410c", font: "sans", density: "compact", title: "EXPENSE SLIP (A5)" },
  { id: "exp12", group: "A5 & Thermal", name: "Thermal 80mm Petty Cash", layout: "thermal", table: "lines", paper: "T80", accent: "#000000", font: "mono", density: "compact", title: "PETTY CASH VOUCHER" },
];
