import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Download, Smartphone } from "lucide-react";
import toast from "react-hot-toast";
import {
  downloadAndroidApk,
  fetchLatestAndroidRelease,
} from "../../services/appVersionService";

function AndroidAppDownloadButton({ variant = "card" }) {
  const [release, setRelease] = useState(null);
  const [busy, setBusy] = useState(false);

  const isNative = Capacitor.isNativePlatform();

  useEffect(() => {
    if (isNative) return undefined;
    let cancelled = false;
    fetchLatestAndroidRelease().then((data) => {
      if (!cancelled) setRelease(data);
    });
    return () => {
      cancelled = true;
    };
  }, [isNative]);

  if (isNative) {
    return null;
  }

  const handleDownload = async () => {
    try {
      setBusy(true);
      const fresh = await fetchLatestAndroidRelease();
      setRelease(fresh);
      if (fresh.apkAvailable === false) {
        toast.error("APK is not uploaded to server yet. Run or wait for the Android build workflow.");
        return;
      }
      await downloadAndroidApk(fresh?.downloadUrl);
    } finally {
      setBusy(false);
    }
  };

  if (variant === "icon") {
    return (
      <button
        type="button"
        className="header-icon-button"
        onClick={handleDownload}
        disabled={busy}
        title={
          release?.latestVersion
            ? `Download TrueBill Android App (v${release.latestVersion})`
            : "Download TrueBill Android App (APK)"
        }
        aria-label="Download Android App"
      >
        <Smartphone size={20} />
      </button>
    );
  }

  if (variant === "menu") {
    return (
      <button
        type="button"
        className="logout-button"
        style={{ color: "var(--primary-color, #16a34a)", marginBottom: 4 }}
        onClick={handleDownload}
        disabled={busy}
      >
        <Download size={17} />
        <span>
          Download Android App
          {release?.latestVersion ? ` (v${release.latestVersion})` : ""}
        </span>
      </button>
    );
  }

  return (
    <div style={{ marginTop: 12, textAlign: "center" }}>
      <button
        type="button"
        onClick={handleDownload}
        disabled={busy}
        style={{
          width: "100%",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          padding: "10px 14px",
          borderRadius: 10,
          border: "1px solid var(--border-color, #dbeafe)",
          background: "var(--primary-soft, #f0fdf4)",
          color: "var(--primary-color, #16a34a)",
          fontWeight: 600,
          fontSize: 13,
          cursor: busy ? "wait" : "pointer",
        }}
      >
        <Smartphone size={16} />
        <span>
          {busy ? "Preparing APK..." : "Download TrueBill Android App"}
        </span>
        {release?.latestVersion && (
          <span
            style={{
              fontSize: 11,
              padding: "2px 6px",
              borderRadius: 6,
              background: "var(--primary-color, #16a34a)",
              color: "#fff",
            }}
          >
            v{release.latestVersion}
          </span>
        )}
      </button>
    </div>
  );
}

export default AndroidAppDownloadButton;
