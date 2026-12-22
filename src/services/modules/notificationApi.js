import apiClient from "../apiClient";

const notificationApi = {
  getNotifications: (params = {}) =>
    apiClient.get("/notifications", { params }),

  getUnreadCount: () =>
    apiClient.get("/notifications/unread-count"),

  markAsRead: (id) =>
    apiClient.patch(`/notifications/${encodeURIComponent(id)}/read`),

  markAllAsRead: () =>
    apiClient.patch("/notifications/read-all"),

  triggerDailyStats: () =>
    apiClient.post("/notifications/trigger-daily-stats"),

  triggerMorningGreeting: () =>
    apiClient.post("/notifications/trigger-morning-greeting"),

  triggerLowStock: () =>
    apiClient.post("/notifications/trigger-low-stock"),

  testFcmPush: () =>
    apiClient.post("/notifications/test-fcm"),

  getDeviceTokens: () =>
    apiClient.get("/notifications/device-tokens"),

  getPreferences: () =>
    apiClient.get("/notification-preferences"),

  updatePreferences: (data) =>
    apiClient.patch("/notification-preferences", data),

  resetPreferences: () =>
    apiClient.patch("/notification-preferences/reset"),
};

export default notificationApi;
