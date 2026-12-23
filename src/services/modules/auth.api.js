import apiClient from "../apiClient";

const authApi = {
  login: (data) =>
    apiClient.post("/auth/login", data),

  sendOtp: (data) =>
    apiClient.post("/auth/otp/send", data),

  verifyOtp: (data) =>
    apiClient.post("/auth/otp/verify", data),

  sendForgotPasswordOtp: (data) =>
    apiClient.post("/auth/forgot-password/send-otp", data),

  resetPassword: (data) =>
    apiClient.post("/auth/forgot-password/reset", data),

  me: () =>
    apiClient.get("/auth/me"),

  completeTour: () =>
    apiClient.post("/auth/tour-completed"),
};

export default authApi;