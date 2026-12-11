/* =====================================================================
   SALES ORDER TEMPLATES
   14 distinct presets across Classic, Formal, Modern, Designer & Compact.
   ===================================================================== */

export const SALES_ORDER_DEFAULT = "so01";

export const SALES_ORDER_TEMPLATES = [
  { id: "so01", group: "Classic", name: "Royal Blue Order", layout: "classic", table: "grid", accent: "#1d4ed8", font: "sans", title: "SALES ORDER" },
  { id: "so02", group: "Classic", name: "Charcoal Serif Order", layout: "classic", table: "lines", accent: "#111827", font: "serif", title: "SALES ORDER" },
  { id: "so03", group: "Classic", name: "Nordic Clean Minimal", layout: "minimal", table: "lines", accent: "#334155", font: "sans", title: "ORDER CONFIRMATION" },
  { id: "so04", group: "Classic", name: "Teal Centered", layout: "centered", table: "soft", accent: "#0f766e", font: "sans", title: "SALES ORDER" },

  { id: "so05", group: "Formal", name: "GST Black Formal", layout: "gst", table: "grid", accent: "#111827", font: "sans", radius: 0, show: { hsnSummary: true }, title: "SALES ORDER" },
  { id: "so06", group: "Formal", name: "Boxed Border Pro", layout: "boxed", table: "grid", accent: "#1e3a8a", font: "sans", radius: 0, title: "SALES ORDER" },

  { id: "so07", group: "Modern", name: "Ocean Banner", layout: "banner", table: "zebra", accent: "#0284c7", font: "sans", title: "SALES ORDER" },
  { id: "so08", group: "Modern", name: "Executive Sidebar", layout: "sidebar", table: "soft", accent: "#1d4ed8", font: "rounded", title: "SALES ORDER" },
  { id: "so09", group: "Modern", name: "Crimson Ribbon", layout: "ribbon", table: "solid", accent: "#be123c", font: "sans", title: "SALES ORDER" },
  { id: "so10", group: "Modern", name: "Split Violet", layout: "split", table: "solid", accent: "#6d28d9", font: "sans", title: "ORDER CONFIRMATION" },

  { id: "so11", group: "Designer", name: "Aurora Teal Panel", layout: "x-aurora", table: "lines", accent: "#0d9488", font: "sans", title: "SALES ORDER" },
  { id: "so12", group: "Designer", name: "Executive Cobalt Band", layout: "x-exec", table: "zebra", accent: "#1e40af", font: "sans", title: "SALES ORDER" },
  { id: "so13", group: "Designer", name: "Prism Emerald", layout: "x-prism", table: "zebra", accent: "#059669", font: "rounded", title: "SALES ORDER" },

  { id: "so14", group: "Compact", name: "A5 Half-Sheet Order", layout: "classic", table: "grid", paper: "A5", accent: "#1d4ed8", font: "sans", density: "compact", title: "SALES ORDER (A5)" },
];
