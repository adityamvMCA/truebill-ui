import apiClient from "../apiClient";

const shareApi = {
  // Send invoice through Email or WhatsApp
  send: (payload) => apiClient.post("/share/send", payload),

  // Record manual share in server history
  logManual: (payload) => apiClient.post("/share/log-manual", payload),

  // Public document link for viewing without downloading
  getDocumentLink: (docType, ref) =>
    apiClient.get(`/documents/${encodeURIComponent(docType)}/${encodeURIComponent(ref)}/link`),

  // Dashboard statistics
  stats: (period = "30d") =>
    apiClient.get("/share/stats", {
      params: { period },
    }),

  // Message logs with pagination and search
  logs: (params = {}) =>
    apiClient.get("/share/logs", {
      params,
    }),

  // Messaging settings
  getSettings: () => apiClient.get("/share/settings"),

  saveSettings: (data) => apiClient.put("/share/settings", data),

  // Templates
  listTemplates: (params = {}) =>
    apiClient.get("/share/templates", {
      params,
    }),

  createTemplate: (data) => apiClient.post("/share/templates", data),

  previewTemplate: (data) => apiClient.post("/share/templates/preview", data),

  syncTemplate: (id) => apiClient.post(`/share/templates/${id}/sync`),

  deleteTemplate: (id) => apiClient.delete(`/share/templates/${id}`),
};

export default shareApi;
