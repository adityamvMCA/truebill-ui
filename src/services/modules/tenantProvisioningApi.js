import apiClient from "../apiClient";

const tenantProvisioningApi = {
  create: (data) => apiClient.post("/tenants", data, { timeout: 180000 }),
  testExternalDb: (data) =>
    apiClient.post("/tenants/test-external-db", data, { timeout: 30000 }),
  syncExternalRegistry: (tenantId) =>
    apiClient.post(`/tenants/${tenantId}/sync-external-registry`, {}, { timeout: 30000 }),
};

export default tenantProvisioningApi;
