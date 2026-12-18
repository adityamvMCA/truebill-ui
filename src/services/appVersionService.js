/* global __TRUEBILL_BUILD_INFO__ */
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Capacitor } from "@capacitor/core";

const getApiOrigin = () => {
  const configured =
    import.meta.env.VITE_BACKEND_ORIGIN ||
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    "https://truebillapi.trustiqtech.com";

  return String(configured)
    .replace(/\/+$/, "")
    .replace(/\/api$/i, "");
};

export const getLocalBuildInfo = () => {
  if (typeof __TRUEBILL_BUILD_INFO__ === "object" && __TRUEBILL_BUILD_INFO__) {
    return __TRUEBILL_BUILD_INFO__;
  }
  return { version: "1.0.0", buildNumber: 1, buildId: "", builtAt: "" };
};

export const fetchLatestAndroidRelease = async () => {
  const origin = getApiOrigin();
  const fallbackUrl = `${origin}/downloads/truebill-latest.apk`;

  try {
    const response = await fetch(`${origin}/api/app-version?t=${Date.now()}`, {
      cache: "no-store",
    });
    if (!response.ok) {
      return { latestVersion: "", downloadUrl: fallbackUrl, releaseNotes: "" };
    }
    const result = await response.json();
    const d = result?.data || {};
    return {
      latestVersion: d.latestVersion || "",
      downloadUrl: d.downloadUrl || fallbackUrl,
      releaseNotes: d.releaseNotes || "",
      apkAvailable: d.apkAvailable !== false,
    };
  } catch {
    return {
      latestVersion: "",
      downloadUrl: fallbackUrl,
      releaseNotes: "",
      apkAvailable: false,
    };
  }
};

export const downloadAndroidApk = async (preloadedUrl = "") => {
  const url = preloadedUrl || (await fetchLatestAndroidRelease()).downloadUrl;
  if (!url) return "";
  if (Capacitor.isNativePlatform()) {
    try {
      await Browser.open({ url });
      return url;
    } catch {
      // fall back to window.open if Browser plugin fails
    }
  }
  window.open(url, "_blank", "noopener,noreferrer");
  return url;
};

export const checkAppVersion = async () => {
  if (Capacitor.isNativePlatform()) {
    try {
      const appInfo = await App.getInfo();
      const installedVersion = appInfo.version;
      const response = await fetch(`${getApiOrigin()}/api/app-version?t=${Date.now()}`, {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Failed to fetch app version");
      }

      const result = await response.json();
      return {
        platform: "android",
        installedVersion,
        ...result.data,
      };
    } catch (error) {
      console.error("Android version check failed:", error);
      return null;
    }
  }

  // Web browser / Dokploy deployment check via un-cached /version.json
  if (import.meta.env.DEV) {
    return null;
  }

  try {
    const local = getLocalBuildInfo();
    if (!local?.buildId) return null;

    const response = await fetch(`/version.json?t=${Date.now()}`, {
      cache: "no-store",
    });
    if (!response.ok) return null;

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) return null;

    const remote = await response.json();
    if (!remote?.buildId || remote.buildId === local.buildId) {
      return null;
    }

    return {
      platform: "web",
      installedVersion: local.version || "1.0.0",
      latestVersion: remote.version || local.version || "1.0.0",
      installedBuildId: local.buildId,
      latestBuildId: remote.buildId,
      builtAt: remote.builtAt,
      updateRequired: false,
    };
  } catch {
    return null;
  }
};
