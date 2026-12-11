/* =====================================================================
   SALES QUOTATION TEMPLATES
   14 distinct presets tailored for Estimates & Proposals.
   ===================================================================== */

export const SALES_QUOTATION_DEFAULT = "sq01";

export const SALES_QUOTATION_TEMPLATES = [
  { id: "sq01", group: "Classic", name: "Emerald Proposal", layout: "classic", table: "grid", accent: "#0f766e", font: "sans", title: "SALES QUOTATION" },
  { id: "sq02", group: "Classic", name: "Warm Serif Estimate", layout: "centered", table: "soft", accent: "#b45309", font: "serif", title: "PRICE ESTIMATE" },
  { id: "sq03", group: "Classic", name: "Swiss Minimalist", layout: "minimal", table: "lines", accent: "#0f172a", font: "sans", title: "QUOTATION" },
  { id: "sq04", group: "Formal", name: "Boxed Formal Quote", layout: "boxed", table: "grid", accent: "#111827", font: "sans", radius: 0, title: "PROFORMA QUOTATION" },
  { id: "sq05", group: "Formal", name: "GST Detailed Quote", layout: "gst", table: "grid", accent: "#1d4ed8", font: "sans", radius: 0, show: { hsnSummary: true }, title: "TAX QUOTATION" },

  { id: "sq06", group: "Modern", name: "Royal Indigo Banner", layout: "banner", table: "solid", accent: "#4338ca", font: "sans", title: "QUOTATION" },
  { id: "sq07", group: "Modern", name: "Plum Ribbon Quote", layout: "ribbon", table: "zebra", accent: "#7e22ce", font: "sans", title: "COMMERCIAL QUOTE" },
  { id: "sq08", group: "Modern", name: "Teal Sidebar Pro", layout: "sidebar", table: "lines", accent: "#0f766e", font: "rounded", title: "SALES QUOTATION" },
  { id: "sq09", group: "Modern", name: "Sunset Split Header", layout: "split", table: "soft", accent: "#c2410c", font: "sans", title: "QUOTATION" },

  { id: "sq10", group: "Designer", name: "Aurora Midnight Quote", layout: "x-aurora", table: "lines", accent: "#4f46e5", font: "sans", title: "PROPOSAL" },
  { id: "sq11", group: "Designer", name: "Executive Forest Quote", layout: "x-exec", table: "zebra", accent: "#15803d", font: "sans", title: "QUOTATION" },
  { id: "sq12", group: "Designer", name: "Editorial Serif Studio", layout: "x-editorial", table: "lines", accent: "#9f1239", font: "serif", title: "Quotation" },
  { id: "sq13", group: "Designer", name: "Prism Sky Modern", layout: "x-prism", table: "zebra", accent: "#0284c7", font: "rounded", title: "ESTIMATE" },

  { id: "sq14", group: "Compact", name: "A5 Pocket Quote", layout: "banner", table: "lines", paper: "A5", accent: "#0f766e", font: "sans", density: "compact", title: "QUOTATION" },
];
