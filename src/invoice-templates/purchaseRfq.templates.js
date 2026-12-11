/* =====================================================================
   PURCHASE RFQ TEMPLATES
   12 distinct Request for Quotation bidding documents.
   ===================================================================== */

export const PURCHASE_RFQ_DEFAULT = "rfq01";

export const PURCHASE_RFQ_TEMPLATES = [
  { id: "rfq01", group: "Standard", name: "Violet Corporate RFQ", layout: "classic", table: "grid", accent: "#6d28d9", font: "sans", title: "REQUEST FOR QUOTATION" },
  { id: "rfq02", group: "Standard", name: "Formal Tender Sheet", layout: "boxed", table: "grid", accent: "#111827", font: "serif", radius: 0, title: "INVITATION TO QUOTE (RFQ)" },
  { id: "rfq03", group: "Standard", name: "Centered Bid Notice", layout: "centered", table: "soft", accent: "#4338ca", font: "sans", title: "REQUEST FOR QUOTATION" },
  { id: "rfq04", group: "Standard", name: "Crisp Minimal RFQ", layout: "minimal", table: "lines", accent: "#334155", font: "sans", title: "RFQ DOCUMENT" },

  { id: "rfq05", group: "Modern", name: "Plum Tender Banner", layout: "banner", table: "solid", accent: "#7e22ce", font: "sans", title: "REQUEST FOR QUOTATION" },
  { id: "rfq06", group: "Modern", name: "Indigo Sidebar Bid", layout: "sidebar", table: "lines", accent: "#4338ca", font: "rounded", title: "SUPPLIER RFQ" },
  { id: "rfq07", group: "Modern", name: "Cyan Ribbon Bid", layout: "ribbon", table: "zebra", accent: "#0891b2", font: "sans", title: "REQUEST FOR QUOTATION" },
  { id: "rfq08", group: "Modern", name: "Split Purple Tender", layout: "split", table: "soft", accent: "#6d28d9", font: "sans", title: "BID REQUEST (RFQ)" },

  { id: "rfq09", group: "Designer", name: "Aurora Tender Panel", layout: "x-aurora", table: "lines", accent: "#6d28d9", font: "sans", title: "RFQ" },
  { id: "rfq10", group: "Designer", name: "Executive Bid Deck", layout: "x-exec", table: "zebra", accent: "#4338ca", font: "sans", title: "REQUEST FOR QUOTE" },
  { id: "rfq11", group: "Designer", name: "Editorial Serif Bid", layout: "x-editorial", table: "lines", accent: "#111827", font: "serif", title: "Request for Quotation" },
  { id: "rfq12", group: "Designer", name: "Prism Royal Bid", layout: "x-prism", table: "zebra", accent: "#7c3aed", font: "rounded", title: "RFQ" },
];
