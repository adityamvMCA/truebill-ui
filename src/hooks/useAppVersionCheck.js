import { useCallback, useEffect, useState } from "react";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { checkAppVersion } from "../services/appVersionService";
import { compareVersions } from "../utils/versionUtils";

const POLL_INTERVAL_MS = 120_000;

export const useAppVersionCheck = () => {
  const [rawUpdate, setRawUpdate] = useState(null);
  const [dismissedKey, setDismissedKey] = useState("");

  const runCheck = useCallback(async () => {
    const data = await checkAppVersion();
    if (!data) return;

    if (data.platform === "web") {
      if (data.latestBuildId && data.latestBuildId !== data.installedBuildId) {
        setRawUpdate({
          ...data,
          isMandatory: Boolean(data.updateRequired),
          key: `web:${data.latestBuildId}`,
        });
      }
      return;
    }

    const installed = data.installedVersion;
    const latest = data.latestVersion;
    const minimum = data.minimumVersion;

    const hasUpdate = compareVersions(latest, installed) > 0;
    const isMandatory =
      Boolean(data.updateRequired) ||
      compareVersions(installed, minimum) < 0;

    if (hasUpdate || isMandatory) {
      setRawUpdate({
        ...data,
        isMandatory,
        key: `android:${latest}`,
      });
    }
  }, []);

  useEffect(() => {
    runCheck();

    const interval = setInterval(runCheck, POLL_INTERVAL_MS);
    const onFocus = () => runCheck();
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        runCheck();
      }
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);

    let appStateHandle = null;
    if (Capacitor.isNativePlatform()) {
      App.addListener("appStateChange", ({ isActive }) => {
        if (isActive) runCheck();
      })
        .then((handle) => {
          appStateHandle = handle;
        })
        .catch(() => {});
    }

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      appStateHandle?.remove?.();
    };
  }, [runCheck]);

  if (!rawUpdate) return null;
  if (!rawUpdate.isMandatory && dismissedKey === rawUpdate.key) {
    return null;
  }

  return {
    ...rawUpdate,
    onDismiss: () => setDismissedKey(rawUpdate.key),
  };
};
