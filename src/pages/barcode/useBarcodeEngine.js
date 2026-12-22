import { useCallback, useRef } from "react";
import { barcodeApi, searchProducts } from "./barcodeApi";
import { cacheServerHit, lookupLocal } from "./barcodeCatalog";

/** Parse Vyapar / myBillBook multiplier syntax like "3*8901234567890" or "2xABC123". */
export const parseBarcodeWithMultiplier = (raw) => {
  let code = String(raw ?? "").trim();
  let multiplier = 1;
  const match = code.match(/^(\d+(?:\.\d+)?)\s*[*xX]\s*(.+)$/);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed) && parsed > 0) multiplier = parsed;
    code = match[2].trim();
  }
  return { barcode: code, multiplier };
};

/**
 * The ONE processing path for camera, Bluetooth/USB keyboard scanners and manual entry.
 * Supports qty*barcode prefixes, IndexedDB local cache, server barcode lookup, and
 * direct Product.barcode / Product.productCode fallback.
 */
export default function useBarcodeEngine({ onFound, onUnknown, enabled = true, dedupeMs = 1200 }) {
  const last = useRef({ code: "", at: 0 });
  const busy = useRef(false);
  const cb = useRef({});
  cb.current = { onFound, onUnknown, enabled };

  return useCallback(async (raw, source = "camera") => {
    const { barcode, multiplier } = parseBarcodeWithMultiplier(raw);
    if (!barcode || barcode.length > 64 || !cb.current.enabled || busy.current) return null;

    const now = Date.now();
    if (last.current.code === barcode && now - last.current.at < dedupeMs) return null;
    last.current = { code: barcode, at: now };

    busy.current = true;
    try {
      const local = await lookupLocal(barcode);
      if (local) {
        const conv = Number(local.packaging?.conversionQuantity) || 1;
        return cb.current.onFound?.({
          barcode,
          source,
          multiplier,
          quantity: multiplier * conv,
          ...local,
        });
      }

      if (navigator.onLine) {
        try {
          const { data } = await barcodeApi.lookup(barcode);
          const hit = data?.data;
          if (hit?.product) {
            await cacheServerHit(barcode, hit).catch(() => {});
            const conv = Number(hit.mapping?.conversionQuantity) || 1;
            return cb.current.onFound?.({
              barcode,
              source,
              multiplier,
              quantity: multiplier * conv,
              product: hit.product,
              packaging: {
                packagingName: hit.mapping?.packagingName || "Unit",
                conversionQuantity: conv,
              },
            });
          }
        } catch (e) {
          if (e?.response?.status && e.response.status !== 404) throw e;
        }

        // Fallback: direct product search by barcode / productCode / sku
        try {
          const pRes = await searchProducts(barcode);
          const list = Array.isArray(pRes?.data?.data)
            ? pRes.data.data
            : Array.isArray(pRes?.data?.products)
              ? pRes.data.products
              : Array.isArray(pRes?.data)
                ? pRes.data
                : [];
          const upper = barcode.toUpperCase();
          const match = list.find(
            (p) =>
              (p.barcode && String(p.barcode).trim().toUpperCase() === upper) ||
              (p.productCode && String(p.productCode).trim().toUpperCase() === upper) ||
              (p.sku && String(p.sku).trim().toUpperCase() === upper),
          );
          if (match) {
            return cb.current.onFound?.({
              barcode,
              source,
              multiplier,
              quantity: multiplier,
              product: match,
              packaging: { packagingName: "Unit", conversionQuantity: 1 },
            });
          }
        } catch {
          /* fall through to unknown */
        }
      }
      return cb.current.onUnknown?.({ barcode, multiplier, source, offline: !navigator.onLine });
    } finally {
      busy.current = false;
    }
  }, [dedupeMs]);
}
