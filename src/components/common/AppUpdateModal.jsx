import React, { useState } from "react";
import Button from "./Form/Button";
import { downloadAndroidApk } from "../../services/appVersionService";

const AppUpdateModal = ({ updateInfo }) => {
  const [reloading, setReloading] = useState(false);

  if (!updateInfo) {
    return null;
  }

  const isWeb = updateInfo.platform === "web";

  const handleUpdate = async () => {
    if (isWeb) {
      try {
        setReloading(true);
        if ("caches" in window) {
          const keys = await window.caches.keys();
          await Promise.all(keys.map((k) => window.caches.delete(k)));
        }
        if ("serviceWorker" in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.unregister()));
        }
      } catch {
        // ignore cache clear errors
      }
      window.location.reload();
      return;
    }

    if (!updateInfo.downloadUrl) {
      return;
    }

    await downloadAndroidApk(updateInfo.downloadUrl);
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 99999,
        padding: "20px",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "420px",
          background: "#fff",
          borderRadius: "16px",
          padding: "28px",
          textAlign: "center",
          boxShadow: "0 20px 60px rgba(0, 0, 0, 0.25)",
        }}
      >
        <div
          style={{
            width: "58px",
            height: "58px",
            margin: "0 auto 16px",
            borderRadius: "50%",
            background: "var(--primary-soft, #dcfce7)",
            color: "var(--primary-color, #16a34a)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "26px",
            fontWeight: 700,
          }}
        >
          ↑
        </div>

        <h3
          style={{
            marginBottom: "8px",
            fontSize: "20px",
            fontWeight: "700",
            color: "var(--text-primary, #0f172a)",
          }}
        >
          New Update Available
        </h3>

        <p
          style={{
            marginBottom: "12px",
            color: "var(--text-secondary, #64748b)",
            fontSize: "14px",
          }}
        >
          {isWeb
            ? "A new version of TrueBill has been deployed. Reload to apply the latest features and fixes."
            : "A new version of the TrueBill Android app is available."}
        </p>

        <p
          style={{
            marginBottom: "18px",
            color: "#334155",
            fontSize: "13px",
            lineHeight: 1.6,
          }}
        >
          Current version: <strong>{updateInfo.installedVersion}</strong>
          <br />
          Latest version: <strong>{updateInfo.latestVersion}</strong>
        </p>

        {updateInfo.releaseNotes && (
          <p
            style={{
              marginBottom: "18px",
              padding: "10px 12px",
              background: "#f8fafc",
              borderRadius: "8px",
              fontSize: "12px",
              color: "#475569",
              textAlign: "left",
            }}
          >
            {updateInfo.releaseNotes}
          </p>
        )}

        <div style={{ display: "flex", gap: "10px", flexDirection: "column" }}>
          <Button
            variant="primary"
            fullWidth
            loading={reloading}
            disabled={!isWeb && !updateInfo.downloadUrl}
            onClick={handleUpdate}
          >
            {isWeb
              ? "Update & Reload Now"
              : updateInfo.downloadUrl
                ? "Download & Update APK"
                : "Update Link Not Available"}
          </Button>

          {!updateInfo.isMandatory && (
            <Button
              variant="secondary"
              fullWidth
              onClick={() => updateInfo.onDismiss?.()}
            >
              Later
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default AppUpdateModal;
