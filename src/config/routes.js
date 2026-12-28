const routes = {
  public: {
    home: "/",
    login: "/login",
    register: "/register",
    results: "/results",
    caPortal: "/ca-portal/:token",
    unauthorized: "/unauthorized",
    notFound: "/404",
  },

  menu: {
    create: "/menu-creation",
  },

  billing: {
    renew: "/billing/renew",
    upgrade: "/upgrade",
  },

  dashboard: {
    index: "/dashboard",
  },

  traders: {
    index: "/traders",
  },

  sales: {
    index: "/sales",

    quotations: "/sales/quotations",
    createQuotation: "/sales/quotations/create",
    viewQuotation: "/sales/quotations/view/:quotationNumber/:revision",
    editQuotation: "/sales/quotations/edit/:quotationNumber/:revision",
    compareQuotations: "/sales/quotations/compare/:comparisonGroupId",
    orders: "/sales/orders",
    orders1: "/sales/orders1",
    createOrder: "/sales/orders/create",
    editOrder: "/sales/orders/edit/:id",
    viewOrder: "/sales/orders/view/:id",

    delivery: "/sales/delivery",
    createDelivery: "/sales/delivery/create",
    editDelivery: "/sales/delivery/edit/:id",
    transporters: "/sales/transporters",

    returns: "/sales/returns",

    invoices: "/sales/invoices",
    pos: "/sales/pos",
    quickBill: "/sales/quick-bill",
    recurringInvoices: "/sales/recurring-invoices",
    priceLists: "/sales/price-lists",
    paymentReminders: "/sales/payment-reminders",
    createInvoice: "/sales/invoices/create",
    viewInvoice: "/sales/invoices/view/:invoiceNumber",
    editInvoice: "/sales/invoices/edit/:invoiceNumber",
  },

  purchase: {
    index: "/purchase",

    requisitions: "/purchase/requisitions",
    createRequisition: "/purchase/requisitions/create",
    editRequisition: "/purchase/requisitions/:requisitionNumber/edit",
    viewRequisition: "/purchase/requisitions/:requisitionNumber",

    rfq: "/purchase/rfq",
    createRfq: "/purchase/rfq/create",
    editRfq: "/purchase/rfq/:rfqNumber/edit",
    viewRfq: "/purchase/rfq/:rfqNumber",
    quotations: "/purchase/quotations",
    quotationComparison: "/purchase/quotation-comparison",

    supplierQuotations: "/purchase/supplier-quotations",
    createSupplierQuotation: "/purchase/supplier-quotations/create",
    editSupplierQuotation:
      "/purchase/supplier-quotations/:quotationNumber/edit",
    viewSupplierQuotation: "/purchase/supplier-quotations/:quotationNumber",

    orders: "/purchase/orders",
    createOrder: "/purchase/orders/create",
    editOrder: "/purchase/orders/:orderNumber/edit",
    viewOrder: "/purchase/orders/:orderNumber",

    grn: "/purchase/grn",
    createGrn: "/purchase/grn/create",

    invoices: "/purchase/invoices",
    createInvoice: "/purchase/invoices/create",
    editInvoice: "/purchase/invoices/edit/:id",
    viewInvoice: "/purchase/invoices/view/:id",
    returns: "/purchase/returns",
    scan:"/purchase-bill-scan"
  },
  inventory: {
    index: "/inventory",

    products: "/inventory/products",
    categories: "/inventory/categories",
    units: "/inventory/units",

    stock: "/inventory/stock",
    warehouses: "/inventory/warehouses",
    brand: "/brand-list",
    hsn: "/hsn-sac-codes",

    tax: "/tax-rates",
    transfer: "/inventory/stock-transfer",

    valuation: "/inventory/stock-valuation",

    stockMovements: "/stock-movements",

    createStockMovement: "/inventory/stock-adjustment",

    adjustment: "/inventory/stock-adjustment",
  },
  customerReceipts: {
    list: "/sales/customer-receipts",
    create: "/sales/customer-receipts/new",
    view: "/sales/customer-receipts/:receiptNumber",
  },

  customers: {
    index: "/customers",
    list: "/customers/list",
    create: "/customers/create",
    edit: "/customers/edit/:id",
    view: "/customers/view/:id",
    groups: "/customers/groups",
    outstanding: "/customers/outstanding",
  },

  suppliers: {
    index: "/suppliers",
    list: "/suppliers/list",
    create: "/suppliers/create",
    edit: "/suppliers/edit/:id",
    view: "/suppliers/view/:id",
    groups: "/suppliers/groups",
    outstanding: "/suppliers/outstanding",
  },

  supplierPayments: {
    list: "/purchase/supplier-payments",
    create: "/purchase/supplier-payments/new",
    view: "/purchase/supplier-payments/:paymentNumber",
  },
  banks: {
    list: "/accounting/banks",
    create: "/accounting/banks/create",
    view: "/accounting/banks/:bankCode",
    edit: "/accounting/banks/:bankCode/edit",
  },
  tds: {
    tdsReg: "/accounting/tds",
    tdsDeduct: "/accounting/tds/deduct",
    tdsNatures: "/accounting/tds/natures",
  },

  accounting: {
    index: "/accounting",

    chartOfAccounts: "/accounting/chart-of-accounts",
    journal: "/accounting/journal",
    ledger: "/accounting/ledger",
    createLedger: "/accounting/ledger/creation",

    receivables: "/accounting/receivables",
    payables: "/accounting/payables",

    bankReconciliation: "/accounting/bank-reconciliation",
    daybook: "/accounting/daybook",
    trialBalance: "/accounting/trial-balance",
    balancesheet: "/accounting/balance-sheet",
    customerledger: "/accounting/customer-ledger",
    supplierledger: "/accounting/supplier-ledger",
    cashBook: "/accounting/cash-book",
    pettyCash: "/accounting/petty-cash",
    cheques: "/accounting/cheques",
    yearClosing: "/accounting/year-closing",
  },

  entrySheet: {
    index: "/entry-sheet",
    all: "/entry-sheet/all",
    create: "/entry-sheet/create",
    approval: "/entry-sheet/approval",
  },

  payments: {
    index: "/payments",

    bankAccounts: "/payments/bank-accounts",
    receipts: "/payments/receipts",
    payments: "/payments/payments",
    transfer: "/payments/bank-transfer",
  },

  expenses: {
    index: "/expenses",
    list: "/expenses/list",
    create: "/expenses/create",
    details: "/expenses/details",
    categories: "/expenses/categories",
    budgets: "/expenses/budgets",
    approval: "/expenses/approval",
  },

  reports: {
    index: "/reports",
    outstanding: "/reports/outstanding",

    sales: "/reports/sales",
    purchase: "/reports/purchase",
    inventory: "/reports/inventory",
    accounting: "/reports/accounting",
    bank: "/accounting/bank-ledger",
    lreport:"/accounting/ledger-insights",
    lfullreport:"/accounting/ledger/:ledgerCode",
    items:"/products/report",
    itemsCode:"/products/:productCode/report",
    billwiseprofit:"/bill-wise-profit",
    audittrail:"/audit-trail",
    pl:"/profit-loss",
    caShare: "/ca-share"
  },

  note: {
    notes: "/accounting/notes",
    noteForm: "/accounting/notes/new",
  },

  tax: {
    index: "/gst-tax",

    summary: "/gst-tax/summary",
    gstReports: "/gst-tax/reports",
    gstReturns: "/gst-tax/returns",
    configuration: "/gst-tax/configuration",
  },

  production: {
    index: "/production",

    orders: "/production/orders",
    bom: "/production/bom",
    workOrders: "/production/work-orders",
    reports: "/production/reports",
  },

  hr: {
    index: "/hr",

    employees: "/hr/employees",
    attendance: "/hr/attendance",
    leave: "/hr/leave",
    payroll: "/hr/payroll",
  },

  assets: {
    index: "/assets",

    list: "/assets/list",
    categories: "/assets/categories",
    depreciation: "/assets/depreciation",
    reports: "/assets/reports",
  },

  settings: {
    index: "/settings",

    company: "/settings/company",
    users: "/settings/users",
    roles: "/settings/roles",
    appearance: "/settings/appearance",
    notifications: "/settings/notifications",
  },

  gmail: {
    index: "/gmail",
    compose: "/gmail/compose",
    mail: "/gmail/mail/:id",
  },

  logistics: {
    index: "/logistics/fleet",
    fleet: "/logistics/fleet",
    drivers: "/logistics/drivers",
    trips: "/logistics/trips",
  },

  driver: {
    login: "/driver/login",
    portal: "/driver",
  },

  developer: {
    emails: "/developer/emails",
    backups: "/developer/backups",
  },
};

export const buildRoute = (route, params = {}) => {
  let path = route;

  Object.entries(params).forEach(([key, value]) => {
    path = path.replace(`:${key}`, value);
  });

  return path;
};

export const isPlatformUser = (user) =>
  ["developer", "support"].includes(user?.platformRole);

export const getDefaultRoute = (user) => {
  if (
    user?.role?.toLowerCase() === "driver" ||
    user?.isDriver ||
    user?.userType?.toLowerCase() === "driver"
  ) {
    return routes.driver.portal;
  }

  if (isPlatformUser(user)) {
    return routes.traders.index;
  }

  return routes.dashboard.index;
};

export default routes;
