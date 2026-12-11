/* =====================================================================
   PURCHASE ORDER TEMPLATES
   14 distinct presets tailored for Purchase Orders & Vendor Procurement.
   ===================================================================== */

export const PURCHASE_ORDER_DEFAULT = "po01";

export const PURCHASE_ORDER_TEMPLATES = [
  { id: "po01", group: "Classic", name: "Corporate Navy PO", layout: "classic", table: "grid", accent: "#1e40af", font: "sans", title: "PURCHASE ORDER" },
  { id: "po02", group: "Classic", name: "Classic Slate Serif", layout: "classic", table: "lines", accent: "#334155", font: "serif", title: "PURCHASE ORDER" },
  { id: "po03", group: "Classic", name: "Forest Procurement", layout: "centered", table: "soft", accent: "#15803d", font: "sans", title: "OFFICIAL PURCHASE ORDER" },
  { id: "po04", group: "Classic", name: "Clean Minimalist PO", layout: "minimal", table: "lines", accent: "#0f172a", font: "sans", title: "PURCHASE ORDER" },

  { id: "po05", group: "Formal", name: "GST Black Purchase Order", layout: "gst", table: "grid", accent: "#111827", font: "sans", radius: 0, show: { hsnSummary: true }, title: "GST PURCHASE ORDER" },
  { id: "po06", group: "Formal", name: "Boxed Maroon Formal", layout: "boxed", table: "grid", accent: "#881337", font: "serif", radius: 0, title: "PURCHASE ORDER" },

  { id: "po07", group: "Modern", name: "Cobalt Banner PO", layout: "banner", table: "zebra", accent: "#1d4ed8", font: "sans", title: "PURCHASE ORDER" },
  { id: "po08", group: "Modern", name: "Amber Executive Sidebar", layout: "sidebar", table: "soft", accent: "#b45309", font: "rounded", title: "PURCHASE ORDER" },
  { id: "po09", group: "Modern", name: "Teal Ribbon Order", layout: "ribbon", table: "solid", accent: "#0f766e", font: "sans", title: "PURCHASE ORDER" },
  { id: "po10", group: "Modern", name: "Split Steel Procurement", layout: "split", table: "solid", accent: "#475569", font: "sans", title: "SUPPLY ORDER" },

  { id: "po11", group: "Designer", name: "Aurora Navy Buyer", layout: "x-aurora", table: "lines", accent: "#1e3a8a", font: "sans", title: "PURCHASE ORDER" },
  { id: "po12", group: "Designer", name: "Executive Charcoal Gold", layout: "x-exec", table: "zebra", accent: "#b45309", font: "sans", title: "PURCHASE ORDER" },
  { id: "po13", group: "Designer", name: "Prism Emerald PO", layout: "x-prism", table: "zebra", accent: "#047857", font: "rounded", title: "PURCHASE ORDER" },

  { id: "po14", group: "Compact", name: "A5 Express PO", layout: "classic", table: "lines", paper: "A5", accent: "#1e40af", font: "sans", density: "compact", title: "PURCHASE ORDER (A5)" },
];
