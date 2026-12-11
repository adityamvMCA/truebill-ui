/* =====================================================================
   ACCOUNTING CREDIT / DEBIT NOTE TEMPLATES
   14 distinct designs for Credit & Debit Adjustment Notes.
   ===================================================================== */

export const ACCOUNTING_NOTE_DEFAULT = "cn01";

export const ACCOUNTING_NOTE_TEMPLATES = [
  { id: "cn01", group: "Classic", name: "Royal Purple Note", layout: "classic", table: "grid", accent: "#7c3aed", font: "sans", title: "CREDIT / DEBIT NOTE" },
  { id: "cn02", group: "Classic", name: "Classic Black Serif Note", layout: "classic", table: "lines", accent: "#111827", font: "serif", title: "CREDIT / DEBIT NOTE" },
  { id: "cn03", group: "Classic", name: "Teal Centered Note", layout: "centered", table: "soft", accent: "#0f766e", font: "sans", title: "ADJUSTMENT NOTE" },
  { id: "cn04", group: "Classic", name: "Minimalist Ledger Note", layout: "minimal", table: "lines", accent: "#334155", font: "sans", title: "CREDIT / DEBIT NOTE" },

  { id: "cn05", group: "GST Standard", name: "GST Black Adjustment Grid", layout: "gst", table: "grid", accent: "#111827", font: "sans", radius: 0, show: { hsnSummary: true }, title: "GST CREDIT / DEBIT NOTE" },
  { id: "cn06", group: "GST Standard", name: "GST Plum Bordered", layout: "gst", table: "grid", accent: "#6d28d9", font: "sans", radius: 0, show: { hsnSummary: true }, title: "GST ADJUSTMENT NOTE" },
  { id: "cn07", group: "GST Standard", name: "Boxed Formal Note", layout: "boxed", table: "grid", accent: "#1e3a8a", font: "sans", radius: 0, title: "ACCOUNTING NOTE" },

  { id: "cn08", group: "Modern", name: "Violet Banner Note", layout: "banner", table: "zebra", accent: "#7c3aed", font: "sans", title: "CREDIT / DEBIT NOTE" },
  { id: "cn09", group: "Modern", name: "Indigo Sidebar Note", layout: "sidebar", table: "soft", accent: "#4338ca", font: "rounded", title: "CREDIT / DEBIT NOTE" },
  { id: "cn10", group: "Modern", name: "Magenta Ribbon Note", layout: "ribbon", table: "solid", accent: "#a21caf", font: "sans", title: "ADJUSTMENT NOTE" },

  { id: "cn11", group: "Designer", name: "Aurora Amethyst", layout: "x-aurora", table: "lines", accent: "#7c3aed", font: "sans", title: "NOTE" },
  { id: "cn12", group: "Designer", name: "Executive Plum Band", layout: "x-exec", table: "zebra", accent: "#6d28d9", font: "sans", title: "ADJUSTMENT NOTE" },
  { id: "cn13", group: "Designer", name: "Editorial Classic Serif", layout: "x-editorial", table: "lines", accent: "#111827", font: "serif", title: "Credit / Debit Note" },

  { id: "cn14", group: "Compact", name: "A5 Half-Sheet Note", layout: "classic", table: "grid", paper: "A5", accent: "#7c3aed", font: "sans", density: "compact", title: "CREDIT / DEBIT NOTE (A5)" },
];
