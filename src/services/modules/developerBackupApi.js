import apiClient from "../apiClient";

const developerBackupApi = {
  getPublicStatus: () => apiClient.get("/backup-status"),
  getDashboard: () => apiClient.get("/developer/backups"),
  saveConfig: (payload) => apiClient.put("/developer/backups/config", payload),
  testConnection: (payload) => apiClient.post("/developer/backups/test", payload),
  runBackup: (tenantCode = "") =>
    apiClient.post("/developer/backups/run", tenantCode ? { tenantCode } : {}),
  restoreFromB2: (payload) => apiClient.post("/developer/backups/restore", payload),
  restoreFromUpload: (formData) =>
    apiClient.post("/developer/backups/restore-upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  downloadBackup: (key) =>
    apiClient.get("/developer/backups/download", {
      params: { key },
      responseType: "blob",
    }),
  deleteBackup: (key) =>
    apiClient.delete("/developer/backups/object", { params: { key } }),

  // Tenant Admin self-service (strictly scoped to current req.tenant)
  getTenantDashboard: () => apiClient.get("/tenant-backup"),
  runTenantBackup: () => apiClient.post("/tenant-backup/run"),
  restoreTenantFromB2: (payload) => apiClient.post("/tenant-backup/restore", payload),
  restoreTenantFromUpload: (formData) =>
    apiClient.post("/tenant-backup/restore-upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  downloadTenantBackup: (key) =>
    apiClient.get("/tenant-backup/download", {
      params: { key },
      responseType: "blob",
    }),
};

export default developerBackupApi;
