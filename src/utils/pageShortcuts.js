import routes from "../config/routes";

export const SHORTCUT_PAGES = [
  { route: routes.dashboard.index, label: "Dashboard", suggested: "Alt+D" },
  { route: routes.sales.createInvoice, label: "Create Sales Invoice", suggested: "Alt+S" },
  { route: routes.sales.invoices, label: "Sales Invoices List", suggested: "Alt+I" },
  { route: routes.sales.quickBill, label: "Quick Bill / POS", suggested: "Alt+Q" },
  { route: routes.sales.pos, label: "POS Counter", suggested: "" },
  { route: routes.sales.quotations, label: "Sales Quotations", suggested: "" },
  { route: routes.sales.orders, label: "Sales Orders", suggested: "" },
  { route: routes.sales.delivery, label: "Delivery Notes", suggested: "" },
  { route: routes.customerReceipts.list, label: "Customer Receipts", suggested: "Alt+R" },
  { route: routes.purchase.createInvoice, label: "Create Purchase Bill", suggested: "Alt+P" },
  { route: routes.purchase.invoices, label: "Purchase Bills List", suggested: "" },
  { route: routes.purchase.orders, label: "Purchase Orders", suggested: "" },
  { route: routes.supplierPayments.list, label: "Supplier Payments", suggested: "" },
  { route: routes.inventory.products, label: "Products & Barcodes", suggested: "Alt+M" },
  { route: routes.customers.list, label: "Customers", suggested: "Alt+C" },
  { route: routes.suppliers.list, label: "Suppliers", suggested: "Alt+V" },
  { route: routes.expenses.list, label: "Expenses", suggested: "Alt+E" },
  { route: routes.accounting.daybook, label: "Daybook", suggested: "" },
  { route: routes.tax.summary, label: "GST Summary", suggested: "" },
  { route: routes.tax.gstReturns, label: "GST Returns (CA Filing)", suggested: "" },
  { route: routes.tax.gstReports, label: "GSTR Reports", suggested: "" },
  { route: routes.settings.company, label: "Company Settings", suggested: "" },
];

export const DEFAULT_SHORTCUT_PRESETS = SHORTCUT_PAGES
  .filter((p) => p.suggested)
  .map((p) => ({ route: p.route, shortcut: p.suggested, label: p.label }));

const RESERVED_COMBOS = new Set([
  "CTRL+C", "CTRL+V", "CTRL+X", "CTRL+A", "CTRL+Z", "CTRL+Y",
  "CTRL+R", "CTRL+W", "CTRL+T", "CTRL+N", "CTRL+K", "CTRL+F",
  "CTRL+P", "CTRL+S", "F1", "F5", "F11", "F12",
]);

const MODIFIER_KEYS = new Set(["Control", "Alt", "Shift", "Meta"]);

function extractPrimaryKey(e) {
  const code = String(e.code || "");
  if (code.startsWith("Key") && code.length === 4) {
    return code.slice(3).toUpperCase();
  }
  if (code.startsWith("Digit") && code.length === 6) {
    return code.slice(5);
  }
  if (/^F([1-9]|1[0-2])$/i.test(e.key || "")) {
    return String(e.key).toUpperCase();
  }
  if (e.key && e.key.length === 1 && /[a-zA-Z0-9]/.test(e.key)) {
    return e.key.toUpperCase();
  }
  return "";
}

/**
 * Converts a KeyboardEvent into a canonical shortcut string like "Alt+S" or "F4",
 * or returns { error } if the key is unsupported or reserved.
 */
export function recordShortcutFromEvent(e) {
  if (MODIFIER_KEYS.has(e.key)) return null;

  const key = extractPrimaryKey(e);
  if (!key) {
    return { error: "Press a letter, number, or function key (F2–F10)." };
  }

  const isFn = /^F([2-9]|10)$/.test(key);
  const hasModifier = e.ctrlKey || e.altKey;
  if (!isFn && !hasModifier) {
    return { error: "Use Alt + Key, Ctrl + Key, or F2–F10 (e.g. Alt+S)." };
  }

  const parts = [];
  if (e.ctrlKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  parts.push(key);

  const combo = parts.join("+");
  if (RESERVED_COMBOS.has(combo.toUpperCase())) {
    return { error: `${combo} is reserved by browser/system shortcuts. Try Alt+${key} or F2–F10.` };
  }

  return { combo };
}

export function normalizeShortcutCombo(raw) {
  const tokens = String(raw || "")
    .split("+")
    .map((t) => t.trim())
    .filter(Boolean);
  if (!tokens.length) return "";
  const upper = tokens.map((t) => t.toUpperCase());
  const parts = [];
  if (upper.includes("CTRL")) parts.push("Ctrl");
  if (upper.includes("ALT")) parts.push("Alt");
  if (upper.includes("SHIFT")) parts.push("Shift");
  const main = upper.find((t) => !["CTRL", "ALT", "SHIFT", "META"].includes(t));
  if (!main) return "";
  parts.push(main);
  return parts.join("+");
}

export function eventMatchesShortcut(e, rawShortcut) {
  const norm = normalizeShortcutCombo(rawShortcut);
  if (!norm) return false;
  const parts = norm.toUpperCase().split("+");
  const mainKey = parts[parts.length - 1];
  const needCtrl = parts.includes("CTRL");
  const needAlt = parts.includes("ALT");
  const needShift = parts.includes("SHIFT");

  if (Boolean(e.ctrlKey) !== needCtrl) return false;
  if (Boolean(e.altKey) !== needAlt) return false;
  if (Boolean(e.shiftKey) !== needShift) return false;
  if (e.metaKey) return false;

  return extractPrimaryKey(e) === mainKey;
}

export function readTenantPageShortcuts() {
  try {
    const selectedRaw = sessionStorage.getItem("selectedTenant");
    const selected = selectedRaw ? JSON.parse(selectedRaw) : null;
    if (Array.isArray(selected?.pageShortcuts)) {
      return selected.pageShortcuts;
    }

    const tenantRaw = localStorage.getItem("tenant");
    const tenant = tenantRaw ? JSON.parse(tenantRaw) : null;
    if (Array.isArray(tenant?.pageShortcuts)) {
      return tenant.pageShortcuts;
    }

    const userRaw = localStorage.getItem("user");
    const user = userRaw ? JSON.parse(userRaw) : null;
    if (Array.isArray(user?.tenant?.pageShortcuts)) {
      return user.tenant.pageShortcuts;
    }
  } catch {
    /* ignore storage parse errors */
  }
  return [];
}
