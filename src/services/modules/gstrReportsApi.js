import apiClient from "../apiClient";

const gstrReportsApi = {
  gstr1: (params = {}) => apiClient.get("/gstr-reports/gstr1", { params }),
  gstr3b: (params = {}) => apiClient.get("/gstr-reports/gstr3b", { params }),
  reconcileGstr2b: (payload = {}) => apiClient.post("/gstr-reports/gstr2b/reconcile", payload),
};

export default gstrReportsApi;