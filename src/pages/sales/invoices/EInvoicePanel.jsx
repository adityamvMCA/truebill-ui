import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { CheckCircle2, Download, FileCode2, QrCode, XCircle, Zap } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../../../components/common/Form/Button";
import salesInvoiceApi from "../../../services/modules/salesInvoiceApi";
import "./ewayBill.css";

const IRN_REGEX = /^[a-fA-F0-9]{64}$/;

export default function EInvoicePanel({ invoice, disabled = false, onUpdated }) {
  const eInv = invoice?.eInvoice || {};
  const status = eInv.status || "NOT_GENERATED";
  const [busy, setBusy] = useState(false);
  const [irn, setIrn] = useState(eInv.irn || "");
  const [ackNumber, setAckNumber] = useState(eInv.ackNumber || "");
  const [ackDate, setAckDate] = useState(
    eInv.ackDate
      ? new Date(eInv.ackDate).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10),
  );
  const [cancelReason, setCancelReason] = useState("DATA_ENTRY_MISTAKE");
  const [cancelRemarks, setCancelRemarks] = useState("");
  const [showCancelForm, setShowCancelForm] = useState(false);

  if (!invoice || invoice.status !== "POSTED") {
    return null;
  }

  const handleGenerateGsp = async () => {
    try {
      setBusy(true);
      const res = await salesInvoiceApi.generateEInvoiceGsp(invoice.invoiceNumber);
      if (res?.data?.invoice && onUpdated) {
        onUpdated(res.data.invoice);
      }
      toast.success(res?.data?.message || "IRN generated via GSP");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to generate IRN via GSP");
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadJson = async () => {
    try {
      setBusy(true);
      const res = await salesInvoiceApi.exportEInvoiceJson(invoice.invoiceNumber);
      const data = res?.data;
      const blob = new Blob([JSON.stringify(data?.payload || {}, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = data?.fileName || `einvoice-${invoice.invoiceNumber}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success("NIC E-Invoice JSON (v1.1) downloaded");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to export E-Invoice JSON");
    } finally {
      setBusy(false);
    }
  };

  const handleRecordIrn = async (e) => {
    e.preventDefault();
    const cleanIrn = irn.trim().toLowerCase();
    if (!IRN_REGEX.test(cleanIrn)) {
      toast.error("IRN must be 64 hexadecimal characters");
      return;
    }
    if (!ackNumber.trim()) {
      toast.error("Acknowledgement number is required");
      return;
    }

    try {
      setBusy(true);
      const res = await salesInvoiceApi.recordEInvoice(invoice.invoiceNumber, {
        irn: cleanIrn,
        ackNumber: ackNumber.trim(),
        ackDate,
      });
      if (res?.data?.invoice && onUpdated) {
        onUpdated(res.data.invoice);
      }
      toast.success("E-Invoice IRN saved on invoice");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to record E-Invoice");
    } finally {
      setBusy(false);
    }
  };

  const handleCancelIrn = async () => {
    try {
      setBusy(true);
      const res = await salesInvoiceApi.cancelEInvoice(invoice.invoiceNumber, {
        reason: cancelReason,
        remarks: cancelRemarks,
      });
      if (res?.data?.invoice && onUpdated) {
        onUpdated(res.data.invoice);
      }
      setShowCancelForm(false);
      toast.success("E-Invoice marked as cancelled");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to cancel E-Invoice");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="ewb-panel" style={{ marginTop: 16 }}>
      <div className="ewb-panel-header">
        <div className="ewb-panel-title">
          <QrCode size={18} />
          <div>
            <h3>GST E-Invoice (IRN &amp; QR)</h3>
            <p>
              Export NIC Schema v1.1 JSON for the IRP portal and store the IRN, Ack No., and signed QR on this invoice.
            </p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span
            className={`ewb-badge ${
              status === "GENERATED"
                ? "is-generated"
                : status === "CANCELLED"
                  ? "is-cancelled"
                  : "is-pending"
            }`}
          >
            {status === "GENERATED"
              ? "IRN Generated"
              : status === "CANCELLED"
                ? "IRN Cancelled"
                : "Pending IRN"}
          </span>

          {status !== "GENERATED" && (
            <Button
              variant="primary"
              icon={Zap}
              onClick={handleGenerateGsp}
              loading={busy}
              disabled={disabled}
            >
              1-Click Generate IRN (GSP)
            </Button>
          )}

          <Button
            variant="secondary"
            icon={Download}
            onClick={handleDownloadJson}
            disabled={disabled || busy}
          >
            Export NIC JSON
          </Button>
        </div>
      </div>

      {status === "GENERATED" ? (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
            padding: 14,
            background: "var(--page-bg, #f8fafc)",
            borderRadius: 8,
            border: "1px solid var(--border-color, #e2e8f0)",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1, minWidth: 240 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--success, #16a34a)", fontWeight: 700, fontSize: "0.85rem" }}>
              <CheckCircle2 size={16} /> Active GST E-Invoice
            </div>
            <div style={{ fontSize: "0.8rem", wordBreak: "break-all" }}>
              <strong>IRN:</strong> <code>{eInv.irn}</code>
            </div>
            <div style={{ fontSize: "0.8rem", color: "var(--text-secondary, #475569)" }}>
              <strong>Ack No:</strong> {eInv.ackNumber} ·{" "}
              <strong>Ack Date:</strong>{" "}
              {eInv.ackDate ? new Date(eInv.ackDate).toLocaleDateString("en-IN") : "-"}
            </div>

            {!showCancelForm ? (
              <div style={{ marginTop: 4 }}>
                <Button
                  variant="danger"
                  size="small"
                  icon={XCircle}
                  onClick={() => setShowCancelForm(true)}
                  disabled={disabled || busy}
                >
                  Cancel E-Invoice
                </Button>
              </div>
            ) : (
              <div style={{ display: "flex", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
                <select
                  className="form-input"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  style={{ width: "auto", minWidth: 160, height: 34 }}
                >
                  <option value="DATA_ENTRY_MISTAKE">Data entry mistake</option>
                  <option value="DUPLICATE">Duplicate IRN</option>
                  <option value="ORDER_CANCELLED">Order cancelled</option>
                  <option value="OTHERS">Others</option>
                </select>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Remarks (optional)"
                  value={cancelRemarks}
                  onChange={(e) => setCancelRemarks(e.target.value)}
                  style={{ width: "auto", minWidth: 180, height: 34 }}
                />
                <Button variant="danger" size="small" loading={busy} onClick={handleCancelIrn}>
                  Confirm Cancel
                </Button>
                <Button variant="secondary" size="small" onClick={() => setShowCancelForm(false)}>
                  Back
                </Button>
              </div>
            )}
          </div>

          {eInv.signedQrCode && (
            <div style={{ textAlign: "center", background: "#fff", padding: 8, borderRadius: 8, border: "1px solid var(--border-color, #e2e8f0)" }}>
              <QRCodeSVG value={eInv.signedQrCode} size={96} />
              <div style={{ fontSize: "0.7rem", color: "var(--text-secondary, #64748b)", marginTop: 4 }}>E-Invoice QR</div>
            </div>
          )}
        </div>
      ) : (
        <form
          onSubmit={handleRecordIrn}
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: 10,
            alignItems: "end",
            marginTop: 10,
          }}
        >
          <div style={{ gridColumn: "span 2" }}>
            <label className="form-label">IRN (64-char hex from IRP)</label>
            <input
              type="text"
              maxLength={64}
              className="form-input"
              placeholder="Paste 64-character IRN"
              value={irn}
              onChange={(e) => setIrn(e.target.value)}
              disabled={disabled || busy}
            />
          </div>

          <div>
            <label className="form-label">Ack Number</label>
            <input
              type="text"
              maxLength={30}
              className="form-input"
              placeholder="e.g. 112010000123456"
              value={ackNumber}
              onChange={(e) => setAckNumber(e.target.value)}
              disabled={disabled || busy}
            />
          </div>

          <div>
            <label className="form-label">Ack Date</label>
            <input
              type="date"
              className="form-input"
              value={ackDate}
              onChange={(e) => setAckDate(e.target.value)}
              disabled={disabled || busy}
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            icon={FileCode2}
            loading={busy}
            disabled={disabled}
          >
            Record IRN
          </Button>
        </form>
      )}
    </section>
  );
}
