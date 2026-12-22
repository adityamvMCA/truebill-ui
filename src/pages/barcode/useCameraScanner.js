import { useCallback, useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import {
  BarcodeFormat,
  BarcodeScanner,
  LensFacing,
} from "@capacitor-mlkit/barcode-scanning";

const isNativePlatform = () => Capacitor.isNativePlatform?.() === true;

const NATIVE_FORMATS = [
  BarcodeFormat.Ean13,
  BarcodeFormat.Ean8,
  BarcodeFormat.UpcA,
  BarcodeFormat.UpcE,
  BarcodeFormat.Code128,
  BarcodeFormat.Code39,
  BarcodeFormat.Code93,
  BarcodeFormat.Codabar,
  BarcodeFormat.Itf,
  BarcodeFormat.QrCode,
  BarcodeFormat.DataMatrix,
];

const WEB_FORMATS = [
  "ean_13",
  "ean_8",
  "code_128",
  "code_39",
  "code_93",
  "codabar",
  "upc_a",
  "upc_e",
  "qr_code",
  "itf",
  "data_matrix",
];

/**
 * Unified camera scanner hook.
 *
 * Native (Capacitor Android/iOS):
 *   - Uses @capacitor-mlkit/barcode-scanning
 *   - ML Kit renders camera natively BEHIND the webview
 *   - We add `barcode-scanner-active` to body → CSS hides all UI, only .bcx-ui/.bcx-frame visible
 *
 * Web browser (Chrome/Edge/Safari/Android WebView):
 *   - Uses native BarcodeDetector API when available (fastest, ~5-10ms/frame)
 *   - Falls back to Html5Qrcode canvas decode (500ms interval)
 *   - Streams live <video> into the viewport div
 */
export default function useCameraScanner({ active, onBarcode }) {
  const isNative = isNativePlatform();

  const [supported, setSupported] = useState(true);
  const [permission, setPermission] = useState("unknown"); // "unknown"|"granted"|"denied"
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [facingBack, setFacingBack] = useState(true);
  const [error, setError] = useState("");
  const [retryTick, setRetryTick] = useState(0);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const intervalRef = useRef(null);
  const nativeListenerRef = useRef(null);
  const html5QrRef = useRef(null);
  const cbRef = useRef(onBarcode);
  cbRef.current = onBarcode;

  // ─── CLEANUP helper ───────────────────────────────────────────────────────
  const stopAll = useCallback(() => {
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
    if (nativeListenerRef.current) { nativeListenerRef.current.remove?.(); nativeListenerRef.current = null; }
    if (html5QrRef.current) {
      try { html5QrRef.current.clear?.(); } catch { /* ignore */ }
      html5QrRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) { videoRef.current.srcObject = null; }
    document.body.classList.remove("barcode-scanner-active");
    if (isNative) {
      BarcodeScanner.removeAllListeners?.().catch(() => {});
      BarcodeScanner.stopScan().catch(() => {});
    }
    setTorchOn(false);
  }, [isNative]);

  // ─── NATIVE (Capacitor ML Kit) ────────────────────────────────────────────
  const startNative = useCallback(async () => {
    try {
      const sup = await BarcodeScanner.isSupported().catch(() => ({ supported: true }));
      if (sup?.supported === false) {
        setSupported(false);
        return;
      }

      let perm = await BarcodeScanner.checkPermissions().catch(() => ({ camera: "prompt" }));
      if (perm.camera !== "granted") {
        perm = await BarcodeScanner.requestPermissions().catch(() => ({ camera: "denied" }));
      }
      if (perm.camera !== "granted") {
        setPermission("denied");
        setError("Camera permission denied. Enable camera permission in App Settings.");
        return;
      }

      setPermission("granted");
      setSupported(true);
      setError("");

      await BarcodeScanner.removeAllListeners().catch(() => {});

      let lastCode = "";
      let lastTime = 0;

      nativeListenerRef.current = await BarcodeScanner.addListener(
        "barcodesScanned",
        ({ barcodes }) => {
          const b = barcodes?.[0];
          const code = b?.rawValue?.trim();
          const now = Date.now();
          if (code && (code !== lastCode || now - lastTime > 1200)) {
            lastCode = code;
            lastTime = now;
            cbRef.current?.(code, b.format);
          }
        },
      );

      // This is the critical step: makes body transparent → native camera visible
      document.body.classList.add("barcode-scanner-active");

      await BarcodeScanner.startScan({
        formats: NATIVE_FORMATS,
        lensFacing: facingBack ? LensFacing.Back : LensFacing.Front,
      });

      const torch = await BarcodeScanner.isTorchAvailable().catch(() => ({ available: false }));
      setTorchAvailable(Boolean(torch?.available));
    } catch (err) {
      document.body.classList.remove("barcode-scanner-active");
      setError(err?.message || "Unable to start native barcode scanner.");
    }
  }, [facingBack]);

  // ─── WEB BROWSER ─────────────────────────────────────────────────────────
  const startWeb = useCallback(async () => {
    if (!navigator?.mediaDevices?.getUserMedia) {
      setSupported(false);
      return;
    }

    try {
      const constraints = {
        video: {
          facingMode: facingBack ? { ideal: "environment" } : { ideal: "user" },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      // Attach stream to video element
      const vid = videoRef.current;
      if (vid) {
        vid.srcObject = stream;
        vid.setAttribute("playsinline", "");
        vid.setAttribute("muted", "");
        // Explicit play (needed for iOS Safari & Android WebView)
        await vid.play().catch(() => {});
      }

      // Check torch
      const track = stream.getVideoTracks()[0];
      const caps = track?.getCapabilities?.() ?? {};
      setTorchAvailable(Boolean(caps?.torch));
      setPermission("granted");
      setSupported(true);
      setError("");

      // ── Detection loop ──────────────────────────────────────────────────
      let lastCode = "";
      let lastTime = 0;
      let scanning = false;

      const emit = (code, format) => {
        const now = Date.now();
        if (code && (code !== lastCode || now - lastTime > 1500)) {
          lastCode = code;
          lastTime = now;
          cbRef.current?.(code, format);
        }
      };

      // Prefer native BarcodeDetector (Chrome 83+, Edge, Android WebView, Opera)
      let detector = null;
      if (typeof window !== "undefined" && "BarcodeDetector" in window) {
        try {
          detector = new window.BarcodeDetector({ formats: WEB_FORMATS });
        } catch {
          detector = null;
        }
      }

      if (detector) {
        // Fast path: hardware-accelerated, ~80ms interval is plenty
        intervalRef.current = setInterval(async () => {
          if (scanning) return;
          const v = videoRef.current;
          if (!v || v.readyState < 2 || v.paused) return;
          scanning = true;
          try {
            const results = await detector.detect(v);
            if (results?.length) emit(results[0].rawValue, results[0].format);
          } catch { /* skip bad frame */ } finally {
            scanning = false;
          }
        }, 80);
      } else {
        // Fallback: Html5Qrcode canvas decode with explicit 1D & 2D formats
        let Html5Qrcode;
        let Html5QrcodeSupportedFormats;
        try {
          const mod = await import("html5-qrcode");
          Html5Qrcode = mod.Html5Qrcode;
          Html5QrcodeSupportedFormats = mod.Html5QrcodeSupportedFormats;
        } catch {
          setError("Barcode library unavailable. Use a physical scanner or type the code.");
          return;
        }

        // Hidden div for Html5Qrcode file scan trick
        let hiddenEl = document.getElementById("bcx-scanner-hidden");
        if (!hiddenEl) {
          hiddenEl = document.createElement("div");
          hiddenEl.id = "bcx-scanner-hidden";
          hiddenEl.style.display = "none";
          document.body.appendChild(hiddenEl);
        }

        const formatsToSupport = Html5QrcodeSupportedFormats
          ? [
              Html5QrcodeSupportedFormats.EAN_13,
              Html5QrcodeSupportedFormats.EAN_8,
              Html5QrcodeSupportedFormats.UPC_A,
              Html5QrcodeSupportedFormats.UPC_E,
              Html5QrcodeSupportedFormats.CODE_128,
              Html5QrcodeSupportedFormats.CODE_39,
              Html5QrcodeSupportedFormats.CODE_93,
              Html5QrcodeSupportedFormats.CODABAR,
              Html5QrcodeSupportedFormats.ITF,
              Html5QrcodeSupportedFormats.QR_CODE,
              Html5QrcodeSupportedFormats.DATA_MATRIX,
            ].filter((f) => f !== undefined)
          : undefined;

        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });

        intervalRef.current = setInterval(async () => {
          if (scanning) return;
          const v = videoRef.current;
          if (!v || v.readyState < 2 || !v.videoWidth || v.paused) return;
          scanning = true;
          try {
            canvas.width = Math.min(1280, v.videoWidth);
            canvas.height = Math.min(720, v.videoHeight);
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height);

            if (!html5QrRef.current) {
              html5QrRef.current = new Html5Qrcode("bcx-scanner-hidden", {
                verbose: false,
                ...(formatsToSupport ? { formatsToSupport } : {}),
              });
            }

            const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.88));
            if (!blob) return;
            const file = new File([blob], "frame.jpg", { type: "image/jpeg" });
            const result = await html5QrRef.current.scanFileV2(file, false).catch(() => null);
            if (result?.decodedText) emit(result.decodedText, result.result?.format?.formatName);
          } catch { /* skip */ } finally {
            scanning = false;
          }
        }, 350);
      }
    } catch (err) {
      const denied = err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError";
      setPermission(denied ? "denied" : "unknown");
      setError(err?.message || "Camera access failed");
    }
  }, [facingBack]);

  // ─── Main effect ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!active) {
      stopAll();
      return;
    }

    if (isNative) {
      startNative();
    } else {
      startWeb();
    }

    return () => stopAll();
  }, [active, isNative, startNative, startWeb, stopAll, retryTick]);

  // ─── Torch ───────────────────────────────────────────────────────────────
  const toggleTorch = useCallback(async () => {
    try {
      if (isNative) {
        await BarcodeScanner.toggleTorch();
        setTorchOn((v) => !v);
      } else if (streamRef.current) {
        const track = streamRef.current.getVideoTracks()[0];
        if (track?.applyConstraints) {
          const next = !torchOn;
          await track.applyConstraints({ advanced: [{ torch: next }] });
          setTorchOn(next);
        }
      }
    } catch { /* ignore */ }
  }, [isNative, torchOn]);

  // ─── Flip camera ─────────────────────────────────────────────────────────
  const flipCamera = useCallback(() => {
    stopAll();
    setFacingBack((f) => !f);
  }, [stopAll]);

  const retryCamera = useCallback(() => {
    stopAll();
    setError("");
    setPermission("unknown");
    setSupported(true);
    setRetryTick((t) => t + 1);
  }, [stopAll]);

  return {
    supported,
    permission,
    torchAvailable,
    torchOn,
    error,
    toggleTorch,
    flipCamera,
    retryCamera,
    videoRef,
    isNative,
    isWeb: !isNative,
  };
}
