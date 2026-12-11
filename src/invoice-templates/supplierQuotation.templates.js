/* =====================================================================
   SUPPLIER QUOTATION TEMPLATES
   12 distinct Vendor Offer & Comparison record designs.
   ===================================================================== */

export const SUPPLIER_QUOTATION_DEFAULT = "supq01";

export const SUPPLIER_QUOTATION_TEMPLATES = [
  { id: "supq01", group: "Classic", name: "Sky Blue Vendor Offer", layout: "classic", table: "grid", accent: "#0369a1", font: "sans", title: "SUPPLIER QUOTATION" },
  { id: "supq02", group: "Classic", name: "Charcoal Offer Lines", layout: "classic", table: "lines", accent: "#1f2937", font: "serif", title: "VENDOR QUOTATION" },
  { id: "supq03", group: "Classic", name: "Minimal Offer Sheet", layout: "minimal", table: "lines", accent: "#475569", font: "sans", title: "VENDOR QUOTE" },
  { id: "supq04", group: "Formal", name: "GST Tax Evaluation", layout: "gst", table: "grid", accent: "#0f766e", font: "sans", radius: 0, show: { hsnSummary: true }, title: "SUPPLIER TAX QUOTE" },

  { id: "supq05", group: "Modern", name: "Deep Teal Banner", layout: "banner", table: "zebra", accent: "#0f766e", font: "sans", title: "SUPPLIER QUOTATION" },
  { id: "supq06", group: "Modern", name: "Steel Sidebar Offer", layout: "sidebar", table: "soft", accent: "#0369a1", font: "rounded", title: "SUPPLIER QUOTATION" },
  { id: "supq07", group: "Modern", name: "Cobalt Ribbon Quote", layout: "ribbon", table: "solid", accent: "#1d4ed8", font: "sans", title: "VENDOR OFFER" },
  { id: "supq08", group: "Modern", name: "Split Navy Vendor", layout: "split", table: "solid", accent: "#1e3a8a", font: "sans", title: "SUPPLIER QUOTATION" },

  { id: "supq09", group: "Designer", name: "Aurora Sky Side", layout: "x-aurora", table: "lines", accent: "#0284c7", font: "sans", title: "VENDOR QUOTE" },
  { id: "supq10", group: "Designer", name: "Executive Sapphire", layout: "x-exec", table: "zebra", accent: "#0369a1", font: "sans", title: "SUPPLIER QUOTE" },
  { id: "supq11", group: "Designer", name: "Editorial Crimson", layout: "x-editorial", table: "lines", accent: "#be123c", font: "serif", title: "Supplier Quotation" },
  { id: "supq12", group: "Designer", name: "Prism Teal Curve", layout: "x-prism", table: "zebra", accent: "#0d9488", font: "rounded", title: "VENDOR QUOTE" },
];
