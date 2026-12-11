/* =====================================================================
   PURCHASE REQUISITION TEMPLATES
   12 distinct internal requisition form designs.
   ===================================================================== */

export const PURCHASE_REQUISITION_DEFAULT = "prq01";

export const PURCHASE_REQUISITION_TEMPLATES = [
  { id: "prq01", group: "Internal Forms", name: "Standard Dept Indents", layout: "boxed", table: "grid", accent: "#334155", font: "sans", radius: 0, title: "PURCHASE REQUISITION" },
  { id: "prq02", group: "Internal Forms", name: "Clean Lines Requisition", layout: "classic", table: "lines", accent: "#0f172a", font: "sans", title: "MATERIAL REQUISITION" },
  { id: "prq03", group: "Internal Forms", name: "Minimal Approval Form", layout: "minimal", table: "lines", accent: "#475569", font: "sans", title: "INDENT SLIP" },
  { id: "prq04", group: "Internal Forms", name: "Centered Store Indent", layout: "centered", table: "soft", accent: "#0369a1", font: "sans", title: "PURCHASE REQUISITION" },

  { id: "prq05", group: "Modern", name: "Slate Banner Indent", layout: "banner", table: "zebra", accent: "#334155", font: "sans", title: "PURCHASE REQUISITION" },
  { id: "prq06", group: "Modern", name: "Orange Urgent Sidebar", layout: "sidebar", table: "grid", accent: "#c2410c", font: "sans", title: "PRIORITY REQUISITION" },
  { id: "prq07", group: "Modern", name: "Blue Ribbon Indent", layout: "ribbon", table: "soft", accent: "#2563eb", font: "rounded", title: "INTERNAL INDENT" },
  { id: "prq08", group: "Modern", name: "Split Teal Dept Form", layout: "split", table: "solid", accent: "#0f766e", font: "sans", title: "PURCHASE REQUISITION" },

  { id: "prq09", group: "Designer", name: "Aurora Operations Panel", layout: "x-aurora", table: "lines", accent: "#334155", font: "sans", title: "REQUISITION" },
  { id: "prq10", group: "Designer", name: "Executive Procurement Card", layout: "x-exec", table: "zebra", accent: "#0369a1", font: "sans", title: "REQUISITION" },
  { id: "prq11", group: "Designer", name: "Prism Slate Pill", layout: "x-prism", table: "zebra", accent: "#475569", font: "rounded", title: "REQUISITION" },

  { id: "prq12", group: "Compact", name: "A5 Quick Indent Slip", layout: "boxed", table: "grid", paper: "A5", accent: "#334155", font: "sans", density: "compact", title: "INDENT SLIP (A5)" },
];
