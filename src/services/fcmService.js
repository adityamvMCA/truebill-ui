import { Capacitor } from "@capacitor/core";
import { FirebaseMessaging } from "@capacitor-firebase/messaging";
import { LocalNotifications } from "@capacitor/local-notifications";
import apiClient from "./apiClient";

let notificationListenerRegistered = false;
let notificationChannelCreated = false;
let lastSyncedSignature = "";
let syncPromise = null;

function dispatchNavigate(route) {
  if (!route || typeof window === "undefined") return;
  const cleanRoute = String(route).startsWith("/") ? String(route) : `/${route}`;
  window.dispatchEvent(new CustomEvent("truebill:navigate", { detail: { route: cleanRoute } }));
}

function getActiveTenantId() {
  try {
    const selected = sessionStorage.getItem("selectedTenantId") || localStorage.getItem("selectedTenantId");
    if (selected) return selected;
    const rawTenant = localStorage.getItem("tenant");
    const tenant = rawTenant ? JSON.parse(rawTenant) : null;
    return tenant?._id || tenant?.id || "";
  } catch {
    return "";
  }
}

/**
 * Configure the Android notification channel for TrueBill.
 */
async function setupNotificationChannel() {
  if (Capacitor.getPlatform() !== "android" || notificationChannelCreated) {
    return;
  }

  try {
    await LocalNotifications.createChannel({
      id: "default",
      name: "TrueBill Notifications",
      description: "TrueBill alerts and business updates",
      importance: 5,
      visibility: 1,
      sound: "default",
      vibration: true,
      lights: true,
      lightColor: "#2563EB",
    });
    notificationChannelCreated = true;
  } catch (err) {
    console.warn("Failed to create Android notification channel:", err);
  }
}

async function registerNotificationListenersOnce() {
  if (notificationListenerRegistered || Capacitor.getPlatform() !== "android") {
    return;
  }

  await FirebaseMessaging.addListener("notificationReceived", async (event) => {
    try {
      const notification = event.notification || {};
      const notifData = notification.data || event.data || {};
      const iconColor = notifData.color || "#2563EB";

      const title = notification.title || notifData.title || "TrueBill";
      const body = notification.body || notifData.body || "";

      if (!title && !body) {
        return;
      }

      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor((Date.now() % 2000000000) + 1),
            title,
            body,
            smallIcon: "ic_stat_truebill",
            iconColor,
            channelId: "default",
            extra: notifData,
            schedule: {
              at: new Date(Date.now() + 200),
            },
          },
        ],
      });
    } catch (error) {
      console.error("Failed to display foreground mobile notification:", error);
    }
  });

  await FirebaseMessaging.addListener("notificationActionPerformed", (event) => {
    const notifData = event.notification?.data || {};
    if (notifData.route) {
      dispatchNavigate(notifData.route);
    }
  });

  await LocalNotifications.addListener("localNotificationActionPerformed", (action) => {
    const extra = action.notification?.extra || {};
    if (extra.route) {
      dispatchNavigate(extra.route);
    }
  });

  await FirebaseMessaging.addListener("tokenReceived", async (event) => {
    if (event?.token && localStorage.getItem("token")) {
      try {
        await apiClient.post("/device-tokens", {
          token: event.token,
          platform: "ANDROID",
        });
        lastSyncedSignature = `${event.token}:${localStorage.getItem("token")}:${getActiveTenantId()}`;
        console.log("Refreshed FCM token synced with backend.");
      } catch (err) {
        console.warn("Failed to sync refreshed FCM token:", err.message);
      }
    }
  });

  notificationListenerRegistered = true;
}

/**
 * Register FCM push notifications and sync device token with backend.
 */
export async function registerFcmToken({ force = false } = {}) {
  if (Capacitor.getPlatform() !== "android") {
    return null;
  }

  await setupNotificationChannel();
  await registerNotificationListenersOnce();

  const authToken = localStorage.getItem("token");
  if (!authToken) {
    return null;
  }

  if (syncPromise) {
    return syncPromise;
  }

  syncPromise = (async () => {
    try {
      await FirebaseMessaging.requestPermissions().catch((err) => {
        console.warn("FirebaseMessaging requestPermissions warning:", err);
        return null;
      });

      await LocalNotifications.requestPermissions().catch((err) => {
        console.warn("LocalNotifications requestPermissions warning:", err);
      });

      const { token } = await FirebaseMessaging.getToken();
      if (!token) {
        console.warn("Firebase did not return a device token.");
        return null;
      }

      const signature = `${token}:${authToken}:${getActiveTenantId()}`;
      if (!force && signature === lastSyncedSignature) {
        return token;
      }

      await apiClient.post("/device-tokens", {
        token,
        platform: "ANDROID",
      });

      lastSyncedSignature = signature;
      console.log("FCM device token registered successfully with backend:", token.slice(0, 15) + "...");
      return token;
    } catch (error) {
      console.error("FCM registration error:", error?.response?.data?.message || error.message || error);
      return null;
    } finally {
      syncPromise = null;
    }
  })();

  return syncPromise;
}
