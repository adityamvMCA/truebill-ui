import { useCallback, useEffect, useState } from "react";
import { Wallet, X } from "lucide-react";
import toast from "react-hot-toast";

import salesInvoiceApi from "../../../services/modules/salesInvoiceApi";
import { formatPaise } from "../invoices/salesInvoiceUtils";
import "./CounterShiftModal.css";

/**
 * Reusable Counter Shift & Daily Z-Report modal for POS Billing and Quick Bill.
 */
export default function CounterShiftModal({ isOpen, onClose, warehouseId = "" }) {
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shiftData, setShiftData] = useState({
    activeShift: null,
    liveSummary: null,
    todaySummary: null,
  });
  const [shiftHistory, setShiftHistory] = useState([]);
  const [openingCashInput, setOpeningCashInput] = useState("0");
  const [closingCashInput, setClosingCashInput] = useState("");
  const [shiftNotes, setShiftNotes] = useState("");

  const loadShiftData = useCallback(async () => {
    setLoading(true);
    try {
      const [curRes, listRes] = await Promise.allSettled([
        salesInvoiceApi.getCurrentShift(),
        salesInvoiceApi.getShifts({ limit: 5 }),
      ]);
      if (curRes.status === "fulfilled" && curRes.value?.data) {
        const payload = curRes.value.data?.data || curRes.value.data;
        setShiftData({
          activeShift: payload?.activeShift || null,
          liveSummary: payload?.liveSummary || null,
          todaySummary: payload?.todaySummary || null,
        });
      }
      if (listRes.status === "fulfilled" && listRes.value?.data) {
        const rows = Array.isArray(listRes.value.data?.data)
          ? listRes.value.data.data
          : Array.isArray(listRes.value.data)
            ? listRes.value.data
            : [];
        setShiftHistory(rows);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadShiftData();
    }
  }, [isOpen, loadShiftData]);

  if (!isOpen) {
    return null;
  }

  const handleOpenShift = async () => {
    if (busy) return;
    try {
      setBusy(true);
      await salesInvoiceApi.openShift({
        openingCash: Number(openingCashInput || 0),
        warehouseId: warehouseId || undefined,
        notes: shiftNotes,
      });
      toast.success("Counter shift opened!");
      setShiftNotes("");
      await loadShiftData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to open shift");
    } finally {
      setBusy(false);
    }
  };

  const handleCloseShift = async () => {
    if (busy || !shiftData.activeShift?._id) return;
    try {
      setBusy(true);
      await salesInvoiceApi.closeShift({
        shiftId: shiftData.activeShift._id,
        closingDeclaredCash: Number(closingCashInput || 0),
        notes: shiftNotes,
      });
      toast.success("Counter shift closed!");
      setClosingCashInput("");
      setShiftNotes("");
      await loadShiftData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to close shift");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pos-modal-overlay" onClick={onClose}>
      <div
        className="pos-modal-card pos-held-modal"
        style={{ maxWidth: 520 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pos-modal-header">
          <h3>
            <Wallet size={18} className="text-primary" />
            <span>Counter Shift &amp; Daily Z-Report</span>
          </h3>
          <button type="button" className="pos-modal-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="pos-receipt-scroll" style={{ background: "#ffffff" }}>
          {loading ? (
            <p style={{ textAlign: "center", color: "#64748b", padding: 20 }}>
              Loading shift &amp; daily summary...
            </p>
          ) : (
            <>
              <h4 style={{ margin: "0 0 8px", fontSize: "0.86rem", color: "#0f172a" }}>
                Today&apos;s Counter Summary (Z-Report)
              </h4>

              <div className="counter-shift-grid">
                <div className="counter-shift-stat">
                  <span>Bills / Gross Sales</span>
                  <strong>
                    {shiftData.todaySummary?.totalBills || 0} bills ·{" "}
                    {formatPaise(shiftData.todaySummary?.grossSalesPaise || 0)}
                  </strong>
                </div>
                <div className="counter-shift-stat">
                  <span>Cash Collected</span>
                  <strong>{formatPaise(shiftData.todaySummary?.cashPaise || 0)}</strong>
                </div>
                <div className="counter-shift-stat">
                  <span>UPI / Card / Bank</span>
                  <strong>
                    {formatPaise(
                      (shiftData.todaySummary?.upiPaise || 0) +
                        (shiftData.todaySummary?.cardPaise || 0) +
                        (shiftData.todaySummary?.bankTransferPaise || 0),
                    )}
                  </strong>
                </div>
                <div className="counter-shift-stat">
                  <span>Credit / Pending Due</span>
                  <strong>
                    {formatPaise(shiftData.todaySummary?.creditOutstandingPaise || 0)}
                  </strong>
                </div>
              </div>

              {shiftData.activeShift ? (
                <div className="counter-shift-box">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "0.82rem",
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    <span>Active Shift: {shiftData.activeShift.shiftNumber}</span>
                    <span style={{ color: "#15803d" }}>
                      Expected Drawer:{" "}
                      {formatPaise(shiftData.liveSummary?.expectedCashPaise || 0)}
                    </span>
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
                    Opening Float: {formatPaise(shiftData.activeShift.openingCashPaise)} · Cash
                    Sales: {formatPaise(shiftData.liveSummary?.cashPaise || 0)}
                  </div>
                  <div style={{ display: "flex", gap: 8, marginTop: 4, flexWrap: "wrap" }}>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="counter-shift-input"
                      placeholder="Counted Cash in Drawer (₹)"
                      value={closingCashInput}
                      onChange={(e) => setClosingCashInput(e.target.value)}
                    />
                    <button
                      type="button"
                      className="pos-btn-new-sale"
                      style={{ flex: "0 0 auto", background: "#dc2626" }}
                      disabled={busy}
                      onClick={handleCloseShift}
                    >
                      {busy ? "Closing..." : "Close Shift"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="counter-shift-box">
                  <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "#0f172a" }}>
                    Open New Counter Shift
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="counter-shift-input"
                      placeholder="Opening Cash Float (₹)"
                      value={openingCashInput}
                      onChange={(e) => setOpeningCashInput(e.target.value)}
                    />
                    <input
                      type="text"
                      className="counter-shift-input"
                      placeholder="Shift note (optional)"
                      value={shiftNotes}
                      onChange={(e) => setShiftNotes(e.target.value)}
                    />
                    <button
                      type="button"
                      className="pos-btn-new-sale"
                      style={{ flex: "0 0 auto" }}
                      disabled={busy}
                      onClick={handleOpenShift}
                    >
                      {busy ? "Opening..." : "Open Shift"}
                    </button>
                  </div>
                </div>
              )}

              {shiftHistory.length > 0 && (
                <div>
                  <h4 style={{ margin: "0 0 6px", fontSize: "0.8rem", color: "#475569" }}>
                    Recent Shifts
                  </h4>
                  {shiftHistory.map((s) => (
                    <div
                      key={s._id}
                      className="pos-held-item-row"
                      style={{ padding: "8px 10px" }}
                    >
                      <div className="pos-held-meta-left">
                        <span className="pos-held-customer">
                          {s.shiftNumber} · {s.status}
                        </span>
                        <span className="pos-held-time">
                          Bills: {s.summary?.totalBills || 0} · Sales:{" "}
                          {formatPaise(s.summary?.grossSalesPaise || 0)} · Variance:{" "}
                          {formatPaise(s.variancePaise || 0)}
                        </span>
                      </div>
                      <span style={{ fontSize: "0.72rem", color: "#64748b" }}>
                        {new Date(s.openedAt).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
