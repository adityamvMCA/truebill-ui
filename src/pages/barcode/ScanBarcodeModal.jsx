import { useEffect, useState } from "react";
import { CheckCircle2, Flashlight, Layers, RefreshCw, SwitchCamera, X } from "lucide-react";
import useBarcodeEngine from "./useBarcodeEngine";
import useCameraScanner from "./useCameraScanner";
import useKeyboardWedge from "./useKeyboardWedge";
import { feedbackOk, feedbackUnknown } from "./feedback";
import "./barcode.css";

/**
 * Full-screen barcode scan modal (Vyapar / myBillBook style).
 *
 * Supports:
 * - Native ML Kit (Capacitor Android/iOS) & Web BarcodeDetector / Html5Qrcode
 * - Single-scan mode (auto-closes on hit) & Continuous multi-scan mode (auto-adds & keeps scanning)
 * - USB / Bluetooth keyboard wedge & manual entry (including qty*barcode like "3*890123...")
 */
export default function ScanBarcodeModal({
  open,
  onClose,
  onFound,
  onUnknown,
  title = "Scan Barcode",
  allowContinuous = false,
  defaultContinuous = false,
}) {
  const [manual, setManual] = useState("");
  const [continuousMode, setContinuousMode] = useState(Boolean(defaultContinuous));
  const [scanCount, setScanCount] = useState(0);
  const [lastBanner, setLastBanner] = useState(null);

  useEffect(() => {
    if (!open) {
      setManual("");
      setScanCount(0);
      setLastBanner(null);
    } else {
      setContinuousMode(Boolean(allowContinuous && defaultContinuous));
    }
  }, [open, allowContinuous, defaultContinuous]);

  const engine = useBarcodeEngine({
    enabled: open,
    dedupeMs: continuousMode ? 1200 : 1500,
    onFound: (f) => {
      feedbackOk();
      if (allowContinuous && continuousMode) {
        setScanCount((c) => c + 1);
        setLastBanner({
          name: f.product?.name || f.barcode,
          qty: Number(f.quantity) || 1,
          unit: f.product?.unit || "",
        });
        onFound?.({ ...f, continuous: true });
      } else {
        onClose?.();
        onFound?.({ ...f, continuous: false });
      }
    },
    onUnknown: (u) => {
      feedbackUnknown();
      onUnknown?.(u);
    },
  });

  const camera = useCameraScanner({
    active: open,
    onBarcode: (code, format) => engine(code, "camera"),
  });

  useKeyboardWedge((code) => engine(code, "wedge"), { enabled: open });

  if (!open) return null;

  const denied = camera.permission === "denied";
  const noCamera = !camera.supported || denied;

  return (
    /*
     * On native: body is transparent, this dialog must also be transparent
     * so the ML Kit camera feed shows through.
     * .bcx-modal-backdrop sets background only on web.
     */
    <div
      className={`bcx-scan-modal-root bcx-ui${camera.isNative ? " is-native" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* ── Top bar ──────────────────────────────────────────────────────── */}
      <div className="bcx-scan-topbar bcx-ui">
        <div className="bcx-scan-title-group">
          <span className="bcx-scan-title">{title}</span>
          {allowContinuous && scanCount > 0 && (
            <span className="mbb-scan-counter-pill">{scanCount} scanned</span>
          )}
        </div>

        <div className="bcx-scan-top-actions">
          {allowContinuous && (
            <button
              type="button"
              className={`mbb-mode-toggle${continuousMode ? " active" : ""}`}
              onClick={() => setContinuousMode((v) => !v)}
              title="Keep camera open to scan multiple items continuously"
            >
              <Layers size={14} />
              <span>{continuousMode ? "Continuous" : "Single Scan"}</span>
            </button>
          )}
          <button
            type="button"
            className="bcx-scan-close bcx-icon-btn"
            aria-label="Close"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* ── Viewport ─────────────────────────────────────────────────────── */}
      <div className="bcx-scan-viewport">
        {/* Web: live video feed */}
        {camera.isWeb && camera.supported && !denied && (
          <video
            ref={camera.videoRef}
            className="bcx-scan-video"
            playsInline
            muted
            autoPlay
          />
        )}

        {/* Scan frame + laser (shown on both native and web) */}
        {!noCamera && (
          <div className="bcx-scan-frame" aria-hidden="true">
            <span className="bcx-scan-corner tl" />
            <span className="bcx-scan-corner tr" />
            <span className="bcx-scan-corner bl" />
            <span className="bcx-scan-corner br" />
            <div className="bcx-scan-laser" />
          </div>
        )}

        {/* Camera tool buttons overlaid top-right of viewport */}
        {!noCamera && (
          <div className="bcx-scan-cam-tools">
            {camera.torchAvailable && (
              <button
                type="button"
                className={`bcx-icon-btn bcx-scan-tool-btn${camera.torchOn ? " is-on" : ""}`}
                onClick={camera.toggleTorch}
                aria-label="Flashlight"
              >
                <Flashlight size={20} />
              </button>
            )}
            <button
              type="button"
              className="bcx-icon-btn bcx-scan-tool-btn"
              onClick={camera.flipCamera}
              aria-label="Switch camera"
            >
              <SwitchCamera size={20} />
            </button>
          </div>
        )}

        {/* Error / permission denied state */}
        {noCamera && (
          <div className="bcx-scan-no-camera bcx-ui">
            <p>
              {denied
                ? "📷 Camera permission denied. Enable camera access in Settings and tap Retry."
                : camera.error
                ? `⚠️ ${camera.error}`
                : "Camera not available. Use Bluetooth/USB scanner or type the code below."}
            </p>
            <button
              type="button"
              className="bcx-btn is-primary"
              style={{ marginTop: 12 }}
              onClick={camera.retryCamera}
            >
              <RefreshCw size={15} /> Retry Camera
            </button>
          </div>
        )}

        {/* Continuous scan live added banner */}
        {lastBanner && (
          <div className="mbb-scan-live-banner" role="status">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <CheckCircle2 size={16} />
              Added: {lastBanner.name} (+{lastBanner.qty} {lastBanner.unit})
            </span>
            <button
              type="button"
              className="bcx-btn"
              style={{ minHeight: 28, padding: "2px 10px", fontSize: 12, background: "#fff", color: "#15803d" }}
              onClick={onClose}
            >
              Done
            </button>
          </div>
        )}

        {/* Hint text at bottom of viewport */}
        {!noCamera && !lastBanner && (
          <p className="bcx-scan-hint-overlay">
            {continuousMode
              ? "Continuous mode: scan items one by one — tap Done when finished"
              : "Point camera at a barcode (1D / QR)"}
          </p>
        )}
      </div>

      {/* ── Bottom: manual entry ─────────────────────────────────────────── */}
      <div className="bcx-scan-footer bcx-ui">
        <form
          className="bcx-manual"
          onSubmit={(e) => {
            e.preventDefault();
            if (manual.trim()) {
              engine(manual.trim(), "manual");
              setManual("");
            }
          }}
        >
          <input
            className="bcx-input"
            data-wedge="1"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            placeholder="Type barcode or qty*barcode (e.g. 2*890123...)"
            inputMode="text"
            autoComplete="off"
          />
          <button
            type="submit"
            className="bcx-btn is-primary"
            disabled={!manual.trim()}
          >
            {continuousMode ? "Add" : "Look up"}
          </button>
          {allowContinuous && scanCount > 0 && (
            <button
              type="button"
              className="bcx-btn"
              style={{ background: "#16a34a", borderColor: "#16a34a", color: "#fff" }}
              onClick={onClose}
            >
              Done ({scanCount})
            </button>
          )}
        </form>
      </div>

      {/* Required hidden container for Html5Qrcode fallback */}
      <div id="bcx-scanner-hidden" style={{ display: "none" }} />
    </div>
  );
}
