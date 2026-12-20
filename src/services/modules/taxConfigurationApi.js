import apiClient from "../apiClient";

const taxConfigurationApi = {
  get: () => apiClient.get("/tax-configuration"),
  save: (data) => apiClient.put("/tax-configuration", data),
  autoSetup: (data = {}) => apiClient.post("/tax-configuration/auto-setup", data),
};

export default taxConfigurationApi;
