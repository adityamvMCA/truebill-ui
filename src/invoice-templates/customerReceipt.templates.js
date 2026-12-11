/* =====================================================================
   CUSTOMER RECEIPT TEMPLATES
   14 distinct templates including Designer Cards, Formal A5 & 80mm Slips.
   ===================================================================== */

export const CUSTOMER_RECEIPT_DEFAULT = "cr01";

export const CUSTOMER_RECEIPT_TEMPLATES = [
  { id: "cr01", group: "Designer", name: "Verified Receipt Card", layout: "x-card", table: "lines", accent: "#15803d", font: "rounded", title: "PAYMENT RECEIPT" },
  { id: "cr02", group: "Designer", name: "Sapphire Receipt Card", layout: "x-card", table: "lines", accent: "#1d4ed8", font: "sans", title: "PAYMENT RECEIPT" },
  { id: "cr03", group: "Designer", name: "Aurora Emerald Panel", layout: "x-aurora", table: "lines", accent: "#059669", font: "sans", title: "OFFICIAL RECEIPT" },
  { id: "cr04", group: "Designer", name: "Executive Teal Band", layout: "x-exec", table: "zebra", accent: "#0f766e", font: "sans", title: "PAYMENT RECEIPT" },
  { id: "cr05", group: "Designer", name: "Prism Mint Modern", layout: "x-prism", table: "zebra", accent: "#10b981", font: "rounded", title: "RECEIPT" },

  { id: "cr06", group: "Classic", name: "Classic Green Receipt", layout: "classic", table: "grid", accent: "#15803d", font: "sans", title: "CUSTOMER RECEIPT" },
  { id: "cr07", group: "Classic", name: "Formal Serif Receipt", layout: "centered", table: "soft", accent: "#111827", font: "serif", title: "ACKNOWLEDGEMENT RECEIPT" },
  { id: "cr08", group: "Classic", name: "Minimal Clean Receipt", layout: "minimal", table: "lines", accent: "#334155", font: "sans", title: "RECEIPT" },

  { id: "cr09", group: "Modern", name: "Emerald Banner", layout: "banner", table: "zebra", accent: "#047857", font: "sans", title: "PAYMENT RECEIPT" },
  { id: "cr10", group: "Modern", name: "Forest Ribbon", layout: "ribbon", table: "solid", accent: "#15803d", font: "sans", title: "CASH / BANK RECEIPT" },
  { id: "cr11", group: "Modern", name: "Boxed Accounts Voucher", layout: "boxed", table: "grid", accent: "#1e293b", font: "sans", radius: 0, title: "RECEIPT VOUCHER" },

  { id: "cr12", group: "A5 & Print", name: "A5 Half-Sheet Receipt", layout: "classic", table: "grid", paper: "A5", accent: "#15803d", font: "sans", density: "compact", title: "PAYMENT RECEIPT (A5)" },
  { id: "cr13", group: "A5 & Print", name: "A5 Receipt Card", layout: "x-card", table: "lines", paper: "A5", accent: "#0f766e", font: "rounded", density: "compact", title: "RECEIPT" },
  { id: "cr14", group: "Thermal", name: "Thermal 80mm Receipt", layout: "thermal", table: "lines", paper: "T80", accent: "#000000", font: "mono", density: "compact", title: "PAYMENT RECEIPT" },
];
