import apiClient from "../apiClient";

const gstrReportsApi = {
  gstr1: (params = {}) => apiClient.get("/gstr-reports/gstr1", { params }),
  gstr3b: (params = {}) => apiClient.get("/gstr-reports/gstr3b", { params }),
  reconcileGstr2b: (payload = {}) =>
    apiClient.post("/gstr-reports/gstr2b/reconcile", payload),
  returnWorkspace: (params = {}) =>
    apiClient.get("/gstr-reports/return-workspace", { params }),
  filingHistory: (params = {}) =>
    apiClient.get("/gstr-reports/filing-history", { params }),
  saveFilingStatus: (payload = {}) =>
    apiClient.put("/gstr-reports/filing-status", payload),
  downloadCaExcel: (params = {}) =>
    apiClient.get("/gstr-reports/ca-excel", {
      params,
      responseType: "blob",
      timeout: 120000,
    }),
  sendToCa: (payload = {}) =>
    apiClient.post("/gstr-reports/send-to-ca", payload, {
      timeout: 120000,
    }),
};

export default gstrReportsApi;
