import axios from "axios";
import apiClient from "../apiClient";

const PUBLIC_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD
    ? "https://truebillapi.trustiqtech.com/api"
    : "http://localhost:5001/api");

const caShareApi = {
  getOverview: (params = {}) => apiClient.get("/ca-share/overview", { params }),

  // Saved CAs
  listProfiles: () => apiClient.get("/ca-share/profiles"),
  createProfile: (payload) => apiClient.post("/ca-share/profiles", payload),
  updateProfile: (id, payload) => apiClient.put(`/ca-share/profiles/${id}`, payload),
  deleteProfile: (id) => apiClient.delete(`/ca-share/profiles/${id}`),

  // Read-only CA Portal Links
  listLinks: () => apiClient.get("/ca-share/links"),
  createLink: (payload) => apiClient.post("/ca-share/links", payload),
  revokeLink: (id) => apiClient.post(`/ca-share/links/${id}/revoke`),

  // Downloads & Sharing
  exportPack: (payload) =>
    apiClient.post("/ca-share/export", payload, {
      responseType: "blob",
      timeout: 120000,
    }),
  sendEmail: (payload) =>
    apiClient.post("/ca-share/send-email", payload, { timeout: 120000 }),
  sendWhatsApp: (payload) =>
    apiClient.post("/ca-share/send-whatsapp", payload, { timeout: 60000 }),

  // Public CA Portal (anonymous / PIN-protected)
  getPublicPortal: (token, unlockToken = "") =>
    axios.get(`${PUBLIC_BASE}/public/ca-portal/${encodeURIComponent(token)}`, {
      headers: unlockToken ? { "x-ca-unlock": unlockToken } : {},
    }),
  unlockPublicPortal: (token, pin) =>
    axios.post(`${PUBLIC_BASE}/public/ca-portal/${encodeURIComponent(token)}/unlock`, {
      pin,
    }),
  downloadPublicExport: (token, format = "ZIP", unlockToken = "") =>
    axios.get(`${PUBLIC_BASE}/public/ca-portal/${encodeURIComponent(token)}/download`, {
      params: { format },
      headers: unlockToken ? { "x-ca-unlock": unlockToken } : {},
      responseType: "blob",
      timeout: 120000,
    }),
};

export default caShareApi;
