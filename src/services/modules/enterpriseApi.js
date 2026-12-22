import apiClient from "../apiClient";

export const priceListApi = {
  list: (params = {}) => apiClient.get("/price-lists", { params }),
  resolve: (params = {}) => apiClient.get("/price-lists/resolve", { params }),
  create: (data) => apiClient.post("/price-lists", data),
  update: (id, data) => apiClient.put(`/price-lists/${id}`, data),
  remove: (id) => apiClient.delete(`/price-lists/${id}`),
};

export const budgetApi = {
  list: (params = {}) => apiClient.get("/budgets", { params }),
  create: (data) => apiClient.post("/budgets", data),
  update: (id, data) => apiClient.put(`/budgets/${id}`, data),
  remove: (id) => apiClient.delete(`/budgets/${id}`),
};

export const chequeApi = {
  list: (params = {}) => apiClient.get("/cheques", { params }),
  create: (data) => apiClient.post("/cheques", data),
  deposit: (id, data = {}) => apiClient.post(`/cheques/${id}/deposit`, data),
  clear: (id, data = {}) => apiClient.post(`/cheques/${id}/clear`, data),
  bounce: (id, data = {}) => apiClient.post(`/cheques/${id}/bounce`, data),
  cancel: (id) => apiClient.post(`/cheques/${id}/cancel`),
};

export const paymentReminderApi = {
  dashboard: () => apiClient.get("/payment-reminders/dashboard"),
  saveConfig: (data) => apiClient.put("/payment-reminders/config", data),
  sendOne: (invoiceId, data) => apiClient.post(`/payment-reminders/send/${invoiceId}`, data),
  runOverdue: (data = {}) => apiClient.post("/payment-reminders/run-overdue", data),
  createPaymentLink: (invoiceId) => apiClient.post(`/payment-reminders/payment-link/${invoiceId}`),
  syncPaymentLink: (invoiceId) => apiClient.post(`/payment-reminders/payment-link/${invoiceId}/sync`),
};

export const fixedAssetApi = {
  list: (params = {}) => apiClient.get("/fixed-assets", { params }),
  create: (data) => apiClient.post("/fixed-assets", data),
  runDepreciation: (data = {}) => apiClient.post("/fixed-assets/run-depreciation", data),
  dispose: (id, data = {}) => apiClient.post(`/fixed-assets/${id}/dispose`, data),
};

export const yearClosingApi = {
  preview: (params = {}) => apiClient.get("/year-closing/preview", { params }),
  close: (data) => apiClient.post("/year-closing/close", data),
  downloadTallyXml: (params = {}) =>
    apiClient.get("/year-closing/tally-xml", { params, responseType: "blob" }),
  caPack: (params = {}) => apiClient.get("/year-closing/ca-pack", { params }),
};

export const developerWhatsAppApi = {
  listTenants: () => apiClient.get("/developer/whatsapp/tenants"),
  updateTenantDefault: (tenantId, data) =>
    apiClient.put(`/developer/whatsapp/tenants/${encodeURIComponent(tenantId)}`, data),
};
