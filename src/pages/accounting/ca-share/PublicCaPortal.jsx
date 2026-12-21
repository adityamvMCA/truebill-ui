import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Briefcase,
  Download,
  FileSpreadsheet,
  KeyRound,
  Lock,
  ShieldCheck,
} from "lucide-react";
import toast from "react-hot-toast";
import caShareApi from "../../../services/modules/caShareApi";
import "./CaShare.css";

const inr = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const triggerBlobDownload = (blobData, fileName) => {
  const url = URL.createObjectURL(blobData instanceof Blob ? blobData : new Blob([blobData]));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

export default function PublicCaPortal() {
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [requiresPin, setRequiresPin] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [unlockToken, setUnlockToken] = useState("");
  const [meta, setMeta] = useState(null);
  const [portalData, setPortalData] = useState(null);
  const [tab, setTab] = useState("overview");
  const [downloading, setDownloading] = useState(false);

  const fetchPortal = useCallback(async (proof = "") => {
    try {
      setLoading(true);
      setError("");
      const res = await caShareApi.getPublicPortal(token, proof);
      const d = res?.data || {};
      if (d.requiresPin) {
        setRequiresPin(true);
        setMeta(d.meta || null);
      } else {
        setRequiresPin(false);
        if (d.unlockToken) setUnlockToken(d.unlockToken);
        setPortalData(d);
      }
    } catch (err) {
      setError(err?.response?.data?.message || "CA Portal link is invalid, revoked, or expired.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchPortal();
  }, [fetchPortal]);

  const handleUnlock = async (e) => {
    e.preventDefault();
    if (!pinInput.trim()) return;
    try {
      setLoading(true);
      const res = await caShareApi.unlockPublicPortal(token, pinInput.trim());
      const d = res?.data || {};
      if (d.unlockToken) setUnlockToken(d.unlockToken);
      setRequiresPin(false);
      setPortalData(d);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Incorrect PIN");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (format) => {
    try {
      setDownloading(true);
      const res = await caShareApi.downloadPublicExport(token, format, unlockToken);
      const extMap = { ZIP: "zip", EXCEL: "xlsx", TALLY_XML: "xml", GSTR1_JSON: "json" };
      const f = portalData?.link?.fromDate || "period";
      const t = portalData?.link?.toDate || "pack";
      triggerBlobDownload(res.data, `TrueBill_CA_${f}_to_${t}.${extMap[format] || "zip"}`);
      toast.success(`Downloaded ${format}`);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Download failed");
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="ca-page" style={{ textAlign: "center", paddingTop: 80 }}>
        Loading Secure CA Portal...
      </div>
    );
  }

  if (error) {
    return (
      <div className="ca-pin-box">
        <Lock size={36} style={{ color: "#dc2626", marginBottom: 12 }} />
        <h2 style={{ margin: "0 0 8px" }}>Link Unavailable</h2>
        <p style={{ color: "#64748b", fontSize: 14 }}>{error}</p>
      </div>
    );
  }

  if (requiresPin) {
    return (
      <form className="ca-pin-box" onSubmit={handleUnlock}>
        <KeyRound size={36} style={{ color: "#2563eb", marginBottom: 10 }} />
        <h2 style={{ margin: "0 0 6px" }}>CA Portal PIN Protected</h2>
        <p style={{ color: "#64748b", fontSize: 13, marginBottom: 18 }}>
          <strong>{meta?.companyName || "Business"}</strong>
          {meta?.gstin ? ` (GSTIN: ${meta.gstin})` : ""}
          <br />
          Period: {meta?.fromDate} to {meta?.toDate}
        </p>
        <input
          type="password"
          value={pinInput}
          onChange={(e) => setPinInput(e.target.value)}
          placeholder="Enter Security PIN"
          style={{
            width: "100%",
            padding: "11px 14px",
            borderRadius: 10,
            border: "1px solid #cbd5e1",
            fontSize: 16,
            textAlign: "center",
            letterSpacing: 4,
            marginBottom: 14,
            boxSizing: "border-box",
          }}
        />
        <button type="submit" className="ca-btn ca-btn-primary" style={{ width: "100%" }}>
          Unlock CA Workspace
        </button>
      </form>
    );
  }

  const link = portalData?.link || {};
  const dataset = portalData?.dataset || {};
  const company = dataset.company || {};
  const ov = dataset.overview || {};

  return (
    <div className="ca-page">
      <div className="ca-portal-banner">
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 14, alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 12, opacity: 0.85, display: "flex", alignItems: "center", gap: 6 }}>
              <ShieldCheck size={15} /> TRUEBILL READ-ONLY CA PORTAL
            </div>
            <h1 style={{ margin: "6px 0 4px", fontSize: 22 }}>{company.name || link.title}</h1>
            <div style={{ fontSize: 13, opacity: 0.9 }}>
              GSTIN: {company.gstin || "Not Set"} &nbsp;|&nbsp; PAN: {company.pan || "-"} &nbsp;|&nbsp;
              Period: {link.fromDate} to {link.toDate}
            </div>
          </div>

          <div className="ca-actions">
            <button
              type="button"
              className="ca-btn"
              onClick={() => handleDownload("EXCEL")}
              disabled={downloading}
            >
              <FileSpreadsheet size={15} /> Excel (.xlsx)
            </button>
            <button
              type="button"
              className="ca-btn"
              onClick={() => handleDownload("TALLY_XML")}
              disabled={downloading}
            >
              <Briefcase size={15} /> Tally XML
            </button>
            <button
              type="button"
              className="ca-btn"
              onClick={() => handleDownload("GSTR1_JSON")}
              disabled={downloading}
            >
              GSTR-1 JSON
            </button>
            <button
              type="button"
              className="ca-btn ca-btn-primary"
              onClick={() => handleDownload("ZIP")}
              disabled={downloading}
            >
              <Download size={15} /> Full CA ZIP
            </button>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="ca-kpis">
        <div className="ca-kpi">
          <div className="ca-kpi-label">Sales ({ov.salesCount || 0})</div>
          <div className="ca-kpi-val">{inr(ov.salesTotal)}</div>
          <div className="ca-kpi-sub">Output GST: {inr(ov.salesTax)}</div>
        </div>
        <div className="ca-kpi">
          <div className="ca-kpi-label">Purchases ({ov.purchaseCount || 0})</div>
          <div className="ca-kpi-val">{inr(ov.purchaseTotal)}</div>
          <div className="ca-kpi-sub">Input ITC: {inr(ov.purchaseItc)}</div>
        </div>
        <div className="ca-kpi">
          <div className="ca-kpi-label">Net GST Est.</div>
          <div className="ca-kpi-val">{inr(ov.netGstPayable)}</div>
        </div>
        <div className="ca-kpi">
          <div className="ca-kpi-label">Expenses ({ov.expenseCount || 0})</div>
          <div className="ca-kpi-val">{inr(ov.expenseTotal)}</div>
        </div>
      </div>

      <div className="ca-tabs">
        {[
          { key: "overview", label: "GSTR-1 B2B & HSN" },
          { key: "sales", label: `Sales (${(dataset.salesInvoices || []).length})` },
          { key: "purchases", label: `Purchases (${(dataset.purchaseBills || []).length})` },
          { key: "expenses", label: `Expenses (${(dataset.expenses || []).length})` },
          { key: "daybook", label: `Daybook (${(dataset.journals || []).length})` },
          { key: "trialBalance", label: `Trial Balance (${(dataset.trialBalance?.rows || []).length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            className={`ca-tab ${tab === t.key ? "active" : ""}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="ca-card ca-table-wrap">
        {tab === "overview" && (
          <table className="ca-table">
            <thead>
              <tr>
                <th>Customer GSTIN</th>
                <th>Customer Name</th>
                <th>Invoice No</th>
                <th>Date</th>
                <th>Taxable</th>
                <th>CGST</th>
                <th>SGST</th>
                <th>IGST</th>
              </tr>
            </thead>
            <tbody>
              {(dataset.gstr1?.b2b || []).map((r, i) => (
                <tr key={i}>
                  <td>{r.gstin}</td>
                  <td>{r.customerName}</td>
                  <td>{r.documentNumber}</td>
                  <td>{String(r.documentDate || "").slice(0, 10)}</td>
                  <td>{inr((r.taxablePaise || 0) / 100)}</td>
                  <td>{inr((r.cgstPaise || 0) / 100)}</td>
                  <td>{inr((r.sgstPaise || 0) / 100)}</td>
                  <td>{inr((r.igstPaise || 0) / 100)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "sales" && (
          <table className="ca-table">
            <thead>
              <tr>
                <th>Invoice No</th>
                <th>Date</th>
                <th>Customer</th>
                <th>GSTIN</th>
                <th>Taxable</th>
                <th>GST</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {(dataset.salesInvoices || []).map((r) => (
                <tr key={r._id}>
                  <td>{r.invoiceNumber}</td>
                  <td>{r.invoiceDate}</td>
                  <td>{r.customerName}</td>
                  <td>{r.customerGstNo || "-"}</td>
                  <td>{inr(r.taxableAmount)}</td>
                  <td>{inr(r.cgstAmount + r.sgstAmount + r.igstAmount)}</td>
                  <td>{inr(r.totalAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "purchases" && (
          <table className="ca-table">
            <thead>
              <tr>
                <th>Bill No</th>
                <th>Supplier Inv</th>
                <th>Date</th>
                <th>Supplier</th>
                <th>GSTIN</th>
                <th>Taxable</th>
                <th>ITC</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {(dataset.purchaseBills || []).map((r) => (
                <tr key={r._id}>
                  <td>{r.billNumber}</td>
                  <td>{r.supplierInvoiceNumber}</td>
                  <td>{r.billDate}</td>
                  <td>{r.supplierName}</td>
                  <td>{r.supplierGstNo || "-"}</td>
                  <td>{inr(r.taxableAmount)}</td>
                  <td>{inr(r.cgstAmount + r.sgstAmount + r.igstAmount)}</td>
                  <td>{inr(r.totalAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "expenses" && (
          <table className="ca-table">
            <thead>
              <tr>
                <th>Expense No</th>
                <th>Date</th>
                <th>Payee</th>
                <th>Taxable</th>
                <th>Tax</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(dataset.expenses || []).map((r) => (
                <tr key={r._id}>
                  <td>{r.expenseNumber}</td>
                  <td>{r.expenseDate}</td>
                  <td>{r.payee || "-"}</td>
                  <td>{inr(r.taxableTotal)}</td>
                  <td>{inr(r.taxTotal)}</td>
                  <td>{inr(r.totalAmount)}</td>
                  <td>{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "daybook" && (
          <table className="ca-table">
            <thead>
              <tr>
                <th>Journal No</th>
                <th>Date</th>
                <th>Type</th>
                <th>Ref</th>
                <th>Debit</th>
                <th>Credit</th>
                <th>Narration</th>
              </tr>
            </thead>
            <tbody>
              {(dataset.journals || []).map((j) => (
                <tr key={j._id}>
                  <td>{j.journalNumber}</td>
                  <td>{j.postingDate}</td>
                  <td>{j.sourceType}</td>
                  <td>{j.sourceNumber || "-"}</td>
                  <td>{inr(j.totalDebit)}</td>
                  <td>{inr(j.totalCredit)}</td>
                  <td>{j.narration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "trialBalance" && (
          <table className="ca-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Ledger</th>
                <th>Group</th>
                <th>Nature</th>
                <th>Debit</th>
                <th>Credit</th>
              </tr>
            </thead>
            <tbody>
              {(dataset.trialBalance?.rows || []).map((r, i) => (
                <tr key={r._id || i}>
                  <td>{r.code}</td>
                  <td>{r.name}</td>
                  <td>{r.groupName || "-"}</td>
                  <td>{r.nature}</td>
                  <td>{inr(r.debit)}</td>
                  <td>{inr(r.credit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
