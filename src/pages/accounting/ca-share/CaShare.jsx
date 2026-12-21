import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  History,
  KeyRound,
  Link2,
  Mail,
  MessageCircle,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  XCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import caShareApi from "../../../services/modules/caShareApi";
import "./CaShare.css";

const PERIOD_PRESETS = [
  { key: "thisMonth", label: "This Month" },
  { key: "lastMonth", label: "Last Month" },
  { key: "thisQuarter", label: "This Quarter" },
  { key: "lastQuarter", label: "Last Quarter" },
  { key: "thisFy", label: "This FY" },
  { key: "lastFy", label: "Last FY" },
  { key: "custom", label: "Custom" },
];

const DEFAULT_SECTIONS = [
  { key: "summary", label: "Executive Summary", group: "Overview" },
  { key: "gstr1", label: "GSTR-1 (B2B, B2CL, B2CS, CDNR, HSN)", group: "GST" },
  { key: "gstr3b", label: "GSTR-3B (Outward & Input ITC)", group: "GST" },
  { key: "salesInvoices", label: "Sales Register (Invoices)", group: "Sales & Purchase" },
  { key: "salesReturns", label: "Sales Returns / Credit Notes", group: "Sales & Purchase" },
  { key: "purchaseBills", label: "Purchase Register (Bills)", group: "Sales & Purchase" },
  { key: "purchaseReturns", label: "Purchase Returns / Debit Notes", group: "Sales & Purchase" },
  { key: "expenses", label: "Expenses Register", group: "Accounting" },
  { key: "tds", label: "TDS Deductions Register", group: "Accounting" },
  { key: "daybook", label: "Daybook & Journal Vouchers (for Tally XML)", group: "Accounting" },
  { key: "trialBalance", label: "Trial Balance", group: "Financials" },
  { key: "profitLoss", label: "Profit & Loss Statement", group: "Financials" },
  { key: "balanceSheet", label: "Balance Sheet", group: "Financials" },
  { key: "bankCash", label: "Bank & Cash Receipts / Payments", group: "Financials" },
];

const FORMATS = [
  { key: "ZIP", title: "Full CA Bundle (.zip)", sub: "Excel + Tally XML + GSTR-1 JSON + CSVs" },
  { key: "EXCEL", title: "Multi-Sheet Excel (.xlsx)", sub: "All registers & statements in 1 workbook" },
  { key: "TALLY_XML", title: "TallyPrime XML (.xml)", sub: "Import ledgers & vouchers into Tally" },
  { key: "GSTR1_JSON", title: "GSTR-1 JSON (.json)", sub: "GST Offline Tool / Portal format" },
];

const pad = (n) => String(n).padStart(2, "0");
const toDateInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const getPeriodDates = (preset, today = new Date()) => {
  const y = today.getFullYear();
  const m = today.getMonth();
  const fyStartYear = m >= 3 ? y : y - 1;

  switch (preset) {
    case "lastMonth":
      return { fromDate: toDateInput(new Date(y, m - 1, 1)), toDate: toDateInput(new Date(y, m, 0)) };
    case "thisQuarter": {
      const q = Math.floor(((m + 9) % 12) / 3);
      const sm = (3 + q * 3) % 12;
      const sy = sm > m ? y - 1 : y;
      return { fromDate: toDateInput(new Date(sy, sm, 1)), toDate: toDateInput(new Date(sy, sm + 3, 0)) };
    }
    case "lastQuarter": {
      const q = Math.floor(((m + 9) % 12) / 3) - 1;
      const adjQ = q < 0 ? 3 : q;
      const sm = (3 + adjQ * 3) % 12;
      const sy = q < 0 ? fyStartYear - 1 : sm > m ? y - 1 : y;
      return { fromDate: toDateInput(new Date(sy, sm, 1)), toDate: toDateInput(new Date(sy, sm + 3, 0)) };
    }
    case "thisFy":
      return { fromDate: `${fyStartYear}-04-01`, toDate: `${fyStartYear + 1}-03-31` };
    case "lastFy":
      return { fromDate: `${fyStartYear - 1}-04-01`, toDate: `${fyStartYear}-03-31` };
    case "thisMonth":
    default:
      return { fromDate: toDateInput(new Date(y, m, 1)), toDate: toDateInput(new Date(y, m + 1, 0)) };
  }
};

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

export default function CaShare() {
  const initialRange = useMemo(() => getPeriodDates("thisMonth"), []);
  const [periodPreset, setPeriodPreset] = useState("thisMonth");
  const [fromDate, setFromDate] = useState(initialRange.fromDate);
  const [toDate, setToDate] = useState(initialRange.toDate);
  const [activeTab, setActiveTab] = useState("share");

  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);

  const [overviewData, setOverviewData] = useState(null);
  const [selectedSections, setSelectedSections] = useState(() =>
    DEFAULT_SECTIONS.map((s) => s.key),
  );
  const [exportFormat, setExportFormat] = useState("ZIP");

  // Recipient / Share Form
  const [selectedCaId, setSelectedCaId] = useState("");
  const [caName, setCaName] = useState("");
  const [caEmail, setCaEmail] = useState("");
  const [caPhone, setCaPhone] = useState("");
  const [messageNote, setMessageNote] = useState("");
  const [includePortalLink, setIncludePortalLink] = useState(true);
  const [expiryDays, setExpiryDays] = useState(15);
  const [portalPin, setPortalPin] = useState("");
  const [linkTitle, setLinkTitle] = useState("");

  // CA Profile Modal/Form
  const [editingProfileId, setEditingProfileId] = useState(null);
  const [profileForm, setProfileForm] = useState({
    name: "",
    firmName: "",
    email: "",
    phone: "",
    icaiMembershipNo: "",
    gstin: "",
    shareFrequency: "MONTHLY",
    autoSendEnabled: false,
    autoSendDayOfMonth: 5,
    defaultFormat: "ZIP",
    isDefault: false,
    notes: "",
  });

  // Live Preview Sub-tab
  const [previewSection, setPreviewSection] = useState("salesInvoices");

  const loadOverview = useCallback(async (f = fromDate, t = toDate) => {
    try {
      setLoading(true);
      const res = await caShareApi.getOverview({ fromDate: f, toDate: t });
      const data = res?.data?.data || null;
      setOverviewData(data);

      const profiles = data?.profiles || [];
      if (profiles.length > 0 && !selectedCaId) {
        const def = profiles.find((p) => p.isDefault) || profiles[0];
        setSelectedCaId(def._id);
        setCaName(def.name || "");
        setCaEmail(def.email || "");
        setCaPhone(def.phone || "");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load CA Share workspace");
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, selectedCaId]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const applyPreset = (key) => {
    setPeriodPreset(key);
    if (key === "custom") return;
    const range = getPeriodDates(key);
    setFromDate(range.fromDate);
    setToDate(range.toDate);
    loadOverview(range.fromDate, range.toDate);
  };

  const handleSelectCa = (id) => {
    setSelectedCaId(id);
    const p = (overviewData?.profiles || []).find((item) => item._id === id);
    if (p) {
      setCaName(p.name || "");
      setCaEmail(p.email || "");
      setCaPhone(p.phone || "");
      if (p.defaultFormat) setExportFormat(p.defaultFormat);
    }
  };

  const toggleSection = (key) => {
    setSelectedSections((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const applySectionBundle = (mode) => {
    if (mode === "ALL") {
      setSelectedSections(DEFAULT_SECTIONS.map((s) => s.key));
    } else if (mode === "GST") {
      setSelectedSections([
        "summary",
        "gstr1",
        "gstr3b",
        "salesInvoices",
        "salesReturns",
        "purchaseBills",
        "purchaseReturns",
      ]);
    } else if (mode === "AUDIT") {
      setSelectedSections([
        "summary",
        "salesInvoices",
        "purchaseBills",
        "expenses",
        "tds",
        "daybook",
        "trialBalance",
        "profitLoss",
        "balanceSheet",
        "bankCash",
      ]);
    }
  };

  const handleDownload = async (fmt = exportFormat) => {
    if (selectedSections.length === 0) {
      toast.error("Select at least one data section");
      return;
    }
    try {
      setWorking(true);
      const res = await caShareApi.exportPack({
        fromDate,
        toDate,
        sections: selectedSections,
        format: fmt,
        caProfileId: selectedCaId || null,
        caName: caName || "Self Download",
      });
      const extMap = {
        EXCEL: "xlsx",
        TALLY_XML: "xml",
        GSTR1_JSON: "json",
        ZIP: "zip",
      };
      const ext = extMap[fmt] || "zip";
      const fileName = `TrueBill_CA_${fromDate}_to_${toDate}.${ext}`;
      triggerBlobDownload(res.data, fileName);
      toast.success(`Downloaded ${fileName}`);
      loadOverview(fromDate, toDate);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Export failed");
    } finally {
      setWorking(false);
    }
  };

  const handleSendEmail = async () => {
    if (!caEmail.trim()) {
      toast.error("Enter your CA's email address");
      return;
    }
    if (selectedSections.length === 0) {
      toast.error("Select at least one data section");
      return;
    }
    try {
      setWorking(true);
      const res = await caShareApi.sendEmail({
        caProfileId: selectedCaId || null,
        caName: caName || "Chartered Accountant",
        caEmail: caEmail.trim(),
        fromDate,
        toDate,
        sections: selectedSections,
        format: exportFormat,
        messageNote,
        includePortalLink,
        expiryDays: Number(expiryDays) || 15,
        pin: portalPin.trim(),
      });
      toast.success(res?.data?.message || `Emailed CA pack to ${caEmail}`);
      loadOverview(fromDate, toDate);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to send email to CA");
    } finally {
      setWorking(false);
    }
  };

  const handleSendWhatsApp = async () => {
    if (!caPhone.trim()) {
      toast.error("Enter your CA's WhatsApp / mobile number");
      return;
    }
    try {
      setWorking(true);
      const res = await caShareApi.sendWhatsApp({
        caProfileId: selectedCaId || null,
        caName: caName || "Chartered Accountant",
        caPhone: caPhone.trim(),
        fromDate,
        toDate,
        sections: selectedSections,
        expiryDays: Number(expiryDays) || 15,
        pin: portalPin.trim(),
      });
      const d = res?.data?.data;
      if (d?.mode === "business") {
        toast.success("Sent directly to CA via WhatsApp Business API");
      } else if (d?.waUrl) {
        window.open(d.waUrl, "_blank", "noopener,noreferrer");
        toast.success("Opened WhatsApp with CA summary & portal link");
      }
      loadOverview(fromDate, toDate);
    } catch (err) {
      toast.error(err?.response?.data?.message || "WhatsApp share failed");
    } finally {
      setWorking(false);
    }
  };

  const handleCreatePortalLink = async () => {
    try {
      setWorking(true);
      const res = await caShareApi.createLink({
        caProfileId: selectedCaId || null,
        caName: caName || "Chartered Accountant",
        caEmail: caEmail.trim(),
        caPhone: caPhone.trim(),
        title: linkTitle.trim() || undefined,
        periodPreset,
        fromDate,
        toDate,
        sections: selectedSections,
        expiryDays: Number(expiryDays) || 15,
        pin: portalPin.trim(),
      });
      const url = res?.data?.data?.portalUrl;
      if (url && navigator.clipboard) {
        await navigator.clipboard.writeText(url).catch(() => {});
      }
      toast.success("Read-only CA Portal link created & copied!");
      setLinkTitle("");
      loadOverview(fromDate, toDate);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create CA portal link");
    } finally {
      setWorking(false);
    }
  };

  const handleRevokeLink = async (id) => {
    try {
      setWorking(true);
      await caShareApi.revokeLink(id);
      toast.success("CA Portal link revoked");
      loadOverview(fromDate, toDate);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to revoke link");
    } finally {
      setWorking(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!profileForm.name.trim()) {
      toast.error("CA Name is required");
      return;
    }
    try {
      setWorking(true);
      if (editingProfileId) {
        await caShareApi.updateProfile(editingProfileId, profileForm);
        toast.success("CA profile updated");
      } else {
        await caShareApi.createProfile(profileForm);
        toast.success("CA profile added");
      }
      setEditingProfileId(null);
      setProfileForm({
        name: "",
        firmName: "",
        email: "",
        phone: "",
        icaiMembershipNo: "",
        gstin: "",
        shareFrequency: "MONTHLY",
        autoSendEnabled: false,
        autoSendDayOfMonth: 5,
        defaultFormat: "ZIP",
        isDefault: false,
        notes: "",
      });
      loadOverview(fromDate, toDate);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save CA profile");
    } finally {
      setWorking(false);
    }
  };

  const handleDeleteProfile = async (id) => {
    try {
      setWorking(true);
      await caShareApi.deleteProfile(id);
      toast.success("CA profile removed");
      if (selectedCaId === id) setSelectedCaId("");
      loadOverview(fromDate, toDate);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to remove CA profile");
    } finally {
      setWorking(false);
    }
  };

  const ov = overviewData?.overview || {};
  const company = overviewData?.company || {};
  const dataset = overviewData?.dataset || {};
  const profiles = overviewData?.profiles || [];
  const links = overviewData?.links || [];
  const logs = overviewData?.logs || [];

  return (
    <div className="ca-page">
      {/* Header */}
      <div className="ca-head">
        <div className="ca-title-wrap">
          <div className="ca-title-icon">
            <Briefcase size={22} />
          </div>
          <div>
            <h1>Share with CA (Accountant Hub)</h1>
            <p>
              Vyapar &amp; myBillBook style CA pack: Excel, Tally XML, GSTR-1/3B JSON,
              auto-monthly email &amp; read-only CA Portal link
            </p>
          </div>
        </div>

        <div className="ca-actions">
          <button
            type="button"
            className="ca-btn"
            onClick={() => loadOverview(fromDate, toDate)}
            disabled={loading || working}
          >
            <RefreshCw size={15} /> Refresh
          </button>
          <button
            type="button"
            className="ca-btn"
            onClick={() => handleDownload("EXCEL")}
            disabled={working}
          >
            <FileSpreadsheet size={15} /> Download Excel
          </button>
          <button
            type="button"
            className="ca-btn ca-btn-primary"
            onClick={() => handleDownload("ZIP")}
            disabled={working}
          >
            <Download size={15} /> Download CA ZIP
          </button>
        </div>
      </div>

      {/* Period Bar */}
      <div className="ca-card">
        <div className="ca-period-bar">
          <div className="ca-pills">
            {PERIOD_PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                className={`ca-pill ${periodPreset === p.key ? "active" : ""}`}
                onClick={() => applyPreset(p.key)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="ca-dates">
            <Calendar size={15} style={{ color: "var(--text-secondary)" }} />
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setPeriodPreset("custom");
                setFromDate(e.target.value);
              }}
            />
            <span>to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setPeriodPreset("custom");
                setToDate(e.target.value);
              }}
            />
            <button
              type="button"
              className="ca-btn ca-btn-sm ca-btn-primary"
              onClick={() => loadOverview(fromDate, toDate)}
              disabled={loading}
            >
              Apply
            </button>
          </div>
        </div>
      </div>

      {(overviewData?.warnings || []).length > 0 && (
        <div className="ca-alert">
          {overviewData.warnings.join(" • ")}
        </div>
      )}

      {/* KPI Strip */}
      <div className="ca-kpis">
        <div className="ca-kpi">
          <div className="ca-kpi-label">Outward Sales ({ov.salesCount || 0} inv)</div>
          <div className="ca-kpi-val">{inr(ov.salesTotal)}</div>
          <div className="ca-kpi-sub">Output GST: {inr(ov.salesTax)}</div>
        </div>
        <div className="ca-kpi">
          <div className="ca-kpi-label">Input Purchases ({ov.purchaseCount || 0} bills)</div>
          <div className="ca-kpi-val">{inr(ov.purchaseTotal)}</div>
          <div className="ca-kpi-sub">Input ITC: {inr(ov.purchaseItc)}</div>
        </div>
        <div className="ca-kpi">
          <div className="ca-kpi-label">Net GST Est. (Out - In)</div>
          <div className="ca-kpi-val">{inr(ov.netGstPayable)}</div>
          <div className="ca-kpi-sub">GSTIN: {company.gstin || "Not Set"}</div>
        </div>
        <div className="ca-kpi">
          <div className="ca-kpi-label">Approved Expenses ({ov.expenseCount || 0})</div>
          <div className="ca-kpi-val">{inr(ov.expenseTotal)}</div>
          <div className="ca-kpi-sub">Daybook Vouchers: {ov.journalCount || 0}</div>
        </div>
        <div className="ca-kpi">
          <div className="ca-kpi-label">Net Profit / (Loss)</div>
          <div className="ca-kpi-val">
            {ov.netProfit !== null && ov.netProfit !== undefined ? inr(ov.netProfit) : "—"}
          </div>
          <div className="ca-kpi-sub">
            TB: {ov.trialBalanceBalanced === true ? "Balanced" : ov.trialBalanceBalanced === false ? "Check Diff" : "—"}
          </div>
        </div>
      </div>

      {/* Main Tabs */}
      <div className="ca-tabs">
        <button
          type="button"
          className={`ca-tab ${activeTab === "share" ? "active" : ""}`}
          onClick={() => setActiveTab("share")}
        >
          <Send size={15} /> Share &amp; Export Pack
        </button>
        <button
          type="button"
          className={`ca-tab ${activeTab === "links" ? "active" : ""}`}
          onClick={() => setActiveTab("links")}
        >
          <Link2 size={15} /> Read-Only CA Portal ({links.filter((l) => !l.isRevoked && !l.isExpired).length})
        </button>
        <button
          type="button"
          className={`ca-tab ${activeTab === "profiles" ? "active" : ""}`}
          onClick={() => setActiveTab("profiles")}
        >
          <UserPlus size={15} /> Saved CAs &amp; Auto-Monthly ({profiles.length})
        </button>
        <button
          type="button"
          className={`ca-tab ${activeTab === "preview" ? "active" : ""}`}
          onClick={() => setActiveTab("preview")}
        >
          <FileText size={15} /> Live Data Preview
        </button>
        <button
          type="button"
          className={`ca-tab ${activeTab === "logs" ? "active" : ""}`}
          onClick={() => setActiveTab("logs")}
        >
          <History size={15} /> Share History ({logs.length})
        </button>
      </div>

      {/* TAB 1: Share & Export */}
      {activeTab === "share" && (
        <div className="ca-split">
          <div className="ca-card">
            <div className="ca-card-head">
              <h2>
                <FileText size={16} /> 1. Choose Reports &amp; Registers to Include
              </h2>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button type="button" className="ca-btn ca-btn-sm" onClick={() => applySectionBundle("ALL")}>
                  Select All
                </button>
                <button type="button" className="ca-btn ca-btn-sm" onClick={() => applySectionBundle("GST")}>
                  GST Filing Only
                </button>
                <button type="button" className="ca-btn ca-btn-sm" onClick={() => applySectionBundle("AUDIT")}>
                  Audit &amp; Books Only
                </button>
              </div>
            </div>

            <div className="ca-sections-grid">
              {DEFAULT_SECTIONS.map((sec) => {
                const checked = selectedSections.includes(sec.key);
                return (
                  <label
                    key={sec.key}
                    className={`ca-check-card ${checked ? "checked" : ""}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSection(sec.key)}
                    />
                    <span>{sec.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="ca-card">
            <div className="ca-card-head">
              <h2>
                <Send size={16} /> 2. Recipient, Format &amp; Share
              </h2>
            </div>

            {profiles.length > 0 && (
              <label className="ca-field" style={{ marginBottom: 12 }}>
                <span>Select Saved CA</span>
                <select
                  value={selectedCaId}
                  onChange={(e) => handleSelectCa(e.target.value)}
                >
                  <option value="">-- Enter manually or pick saved CA --</option>
                  {profiles.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} {p.firmName ? `(${p.firmName})` : ""} {p.isDefault ? "★ Default" : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="ca-grid-2" style={{ marginBottom: 12 }}>
              <label className="ca-field">
                <span>CA Name</span>
                <input
                  value={caName}
                  onChange={(e) => setCaName(e.target.value)}
                  placeholder="e.g. CA Rajesh Sharma"
                />
              </label>
              <label className="ca-field">
                <span>CA Email</span>
                <input
                  type="email"
                  value={caEmail}
                  onChange={(e) => setCaEmail(e.target.value)}
                  placeholder="ca@firm.com"
                />
              </label>
              <label className="ca-field">
                <span>CA WhatsApp / Mobile</span>
                <input
                  value={caPhone}
                  onChange={(e) => setCaPhone(e.target.value)}
                  placeholder="9876543210"
                />
              </label>
              <label className="ca-field">
                <span>Portal PIN Lock (Optional 4-6 digits)</span>
                <input
                  value={portalPin}
                  onChange={(e) => setPortalPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="e.g. 2026"
                />
              </label>
            </div>

            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)" }}>
              Export File Format
            </div>
            <div className="ca-format-grid">
              {FORMATS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={`ca-format-card ${exportFormat === f.key ? "active" : ""}`}
                  onClick={() => setExportFormat(f.key)}
                >
                  <strong>{f.title}</strong>
                  <small>{f.sub}</small>
                </button>
              ))}
            </div>

            <label className="ca-field" style={{ marginBottom: 12 }}>
              <span>Note for CA (Optional)</span>
              <textarea
                rows={2}
                value={messageNote}
                onChange={(e) => setMessageNote(e.target.value)}
                placeholder="e.g. Please file GSTR-1 and check input credit for this period."
              />
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginBottom: 14 }}>
              <input
                type="checkbox"
                checked={includePortalLink}
                onChange={(e) => setIncludePortalLink(e.target.checked)}
              />
              <span>Also attach a Read-Only CA Portal link ({expiryDays} days expiry) inside email</span>
            </label>

            <div className="ca-actions">
              <button
                type="button"
                className="ca-btn ca-btn-primary"
                onClick={handleSendEmail}
                disabled={working}
              >
                <Mail size={15} /> Email CA Pack
              </button>
              <button
                type="button"
                className="ca-btn ca-btn-whatsapp"
                onClick={handleSendWhatsApp}
                disabled={working}
              >
                <MessageCircle size={15} /> Send via WhatsApp
              </button>
              <button
                type="button"
                className="ca-btn"
                onClick={() => handleDownload(exportFormat)}
                disabled={working}
              >
                <Download size={15} /> Download {exportFormat}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CA Portal Links */}
      {activeTab === "links" && (
        <>
          <div className="ca-card">
            <div className="ca-card-head">
              <h2>
                <KeyRound size={16} /> Generate Read-Only CA Access Link (Like myBillBook)
              </h2>
            </div>
            <div className="ca-grid-2" style={{ marginBottom: 14 }}>
              <label className="ca-field">
                <span>Link Title</span>
                <input
                  value={linkTitle}
                  onChange={(e) => setLinkTitle(e.target.value)}
                  placeholder={`CA Pack (${fromDate} to ${toDate})`}
                />
              </label>
              <label className="ca-field">
                <span>CA Name</span>
                <input
                  value={caName}
                  onChange={(e) => setCaName(e.target.value)}
                  placeholder="CA Name"
                />
              </label>
              <label className="ca-field">
                <span>Link Expiry</span>
                <select value={expiryDays} onChange={(e) => setExpiryDays(Number(e.target.value))}>
                  <option value={7}>7 Days</option>
                  <option value={15}>15 Days</option>
                  <option value={30}>30 Days</option>
                  <option value={90}>90 Days</option>
                  <option value={365}>1 Year</option>
                </select>
              </label>
              <label className="ca-field">
                <span>Optional Security PIN (4–6 digits)</span>
                <input
                  value={portalPin}
                  onChange={(e) => setPortalPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="Leave blank for no PIN"
                />
              </label>
            </div>
            <button
              type="button"
              className="ca-btn ca-btn-primary"
              onClick={handleCreatePortalLink}
              disabled={working}
            >
              <Link2 size={15} /> Generate &amp; Copy CA Portal Link
            </button>
          </div>

          <div className="ca-card">
            <div className="ca-card-head">
              <h2>
                <ShieldCheck size={16} /> Shared CA Portal Links
              </h2>
            </div>
            <div className="ca-table-wrap">
              <table className="ca-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>CA</th>
                    <th>Period</th>
                    <th>Security</th>
                    <th>Views</th>
                    <th>Expires</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {links.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ color: "var(--text-secondary)" }}>
                        No CA portal links generated yet.
                      </td>
                    </tr>
                  ) : (
                    links.map((lnk) => (
                      <tr key={lnk._id}>
                        <td style={{ fontWeight: 600 }}>{lnk.title}</td>
                        <td>{lnk.caName}</td>
                        <td>
                          {lnk.fromDate} → {lnk.toDate}
                        </td>
                        <td>{lnk.hasPin ? "PIN Locked" : "Open Token"}</td>
                        <td>{lnk.accessCount || 0}</td>
                        <td>{new Date(lnk.expiresAt).toLocaleDateString("en-IN")}</td>
                        <td>
                          {lnk.isRevoked ? (
                            <span className="ca-badge ca-badge-red">Revoked</span>
                          ) : lnk.isExpired ? (
                            <span className="ca-badge ca-badge-amber">Expired</span>
                          ) : (
                            <span className="ca-badge ca-badge-green">Active</span>
                          )}
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: 6 }}>
                            <button
                              type="button"
                              className="ca-btn ca-btn-sm"
                              onClick={() => {
                                navigator.clipboard?.writeText(lnk.portalUrl);
                                toast.success("Copied CA Portal URL");
                              }}
                            >
                              <Copy size={13} /> Copy
                            </button>
                            <a
                              href={lnk.portalUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="ca-btn ca-btn-sm"
                              style={{ textDecoration: "none" }}
                            >
                              <ExternalLink size={13} /> Open
                            </a>
                            {!lnk.isRevoked && (
                              <button
                                type="button"
                                className="ca-btn ca-btn-sm ca-btn-danger"
                                onClick={() => handleRevokeLink(lnk._id)}
                              >
                                <XCircle size={13} /> Revoke
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TAB 3: Saved CAs & Auto-Schedule */}
      {activeTab === "profiles" && (
        <div className="ca-split">
          <form className="ca-card" onSubmit={handleSaveProfile}>
            <div className="ca-card-head">
              <h2>
                <UserPlus size={16} /> {editingProfileId ? "Edit CA Profile" : "Add Chartered Accountant"}
              </h2>
            </div>

            <div className="ca-grid-2" style={{ marginBottom: 12 }}>
              <label className="ca-field">
                <span>CA Name *</span>
                <input
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="CA Rajesh Sharma"
                />
              </label>
              <label className="ca-field">
                <span>CA Firm Name</span>
                <input
                  value={profileForm.firmName}
                  onChange={(e) => setProfileForm((f) => ({ ...f, firmName: e.target.value }))}
                  placeholder="Sharma & Associates"
                />
              </label>
              <label className="ca-field">
                <span>Email (Required for Auto-Monthly)</span>
                <input
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="ca@firm.com"
                />
              </label>
              <label className="ca-field">
                <span>WhatsApp / Phone</span>
                <input
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="9876543210"
                />
              </label>
              <label className="ca-field">
                <span>ICAI Membership No</span>
                <input
                  value={profileForm.icaiMembershipNo}
                  onChange={(e) => setProfileForm((f) => ({ ...f, icaiMembershipNo: e.target.value }))}
                  placeholder="e.g. 512345"
                />
              </label>
              <label className="ca-field">
                <span>Default Export Format</span>
                <select
                  value={profileForm.defaultFormat}
                  onChange={(e) => setProfileForm((f) => ({ ...f, defaultFormat: e.target.value }))}
                >
                  <option value="ZIP">Full CA Bundle (.zip)</option>
                  <option value="EXCEL">Excel Workbook (.xlsx)</option>
                  <option value="TALLY_XML">TallyPrime XML (.xml)</option>
                  <option value="GSTR1_JSON">GSTR-1 JSON</option>
                </select>
              </label>
              <label className="ca-field">
                <span>Auto-Send Day of Month (1–28)</span>
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={profileForm.autoSendDayOfMonth}
                  onChange={(e) =>
                    setProfileForm((f) => ({ ...f, autoSendDayOfMonth: Number(e.target.value) }))
                  }
                />
              </label>
              <label className="ca-field">
                <span>Share Frequency</span>
                <select
                  value={profileForm.shareFrequency}
                  onChange={(e) => setProfileForm((f) => ({ ...f, shareFrequency: e.target.value }))}
                >
                  <option value="MONTHLY">Monthly (GST Filing)</option>
                  <option value="QUARTERLY">Quarterly</option>
                  <option value="MANUAL">Manual Only</option>
                </select>
              </label>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14, fontSize: 13 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  type="checkbox"
                  checked={profileForm.autoSendEnabled}
                  onChange={(e) => setProfileForm((f) => ({ ...f, autoSendEnabled: e.target.checked }))}
                />
                <span>Enable automatic monthly email on day {profileForm.autoSendDayOfMonth} for previous month</span>
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  type="checkbox"
                  checked={profileForm.isDefault}
                  onChange={(e) => setProfileForm((f) => ({ ...f, isDefault: e.target.checked }))}
                />
                <span>Set as primary / default CA</span>
              </label>
            </div>

            <div className="ca-actions">
              <button type="submit" className="ca-btn ca-btn-primary" disabled={working}>
                <Plus size={15} /> {editingProfileId ? "Update CA" : "Save CA Profile"}
              </button>
              {editingProfileId && (
                <button
                  type="button"
                  className="ca-btn"
                  onClick={() => {
                    setEditingProfileId(null);
                    setProfileForm({
                      name: "",
                      firmName: "",
                      email: "",
                      phone: "",
                      icaiMembershipNo: "",
                      gstin: "",
                      shareFrequency: "MONTHLY",
                      autoSendEnabled: false,
                      autoSendDayOfMonth: 5,
                      defaultFormat: "ZIP",
                      isDefault: false,
                      notes: "",
                    });
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="ca-card">
            <div className="ca-card-head">
              <h2>
                <Building2 size={16} /> Saved CAs ({profiles.length})
              </h2>
            </div>

            {profiles.length === 0 ? (
              <p style={{ color: "var(--text-secondary)", fontSize: 13 }}>
                No CAs saved yet. Add your CA on the left for 1-click email, WhatsApp, and automated monthly GST pack delivery.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {profiles.map((p) => (
                  <div
                    key={p._id}
                    style={{
                      border: "1px solid var(--border-color, #e2e8f0)",
                      borderRadius: 12,
                      padding: "12px 14px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>
                        {p.name}{" "}
                        {p.isDefault && <span className="ca-badge ca-badge-blue">Default</span>}
                        {p.autoSendEnabled && (
                          <span className="ca-badge ca-badge-green" style={{ marginLeft: 6 }}>
                            Auto Day {p.autoSendDayOfMonth}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 3 }}>
                        {[p.firmName, p.email, p.phone, p.icaiMembershipNo ? `ICAI: ${p.icaiMembershipNo}` : ""]
                          .filter(Boolean)
                          .join(" • ")}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className="ca-btn ca-btn-sm"
                        onClick={() => {
                          setEditingProfileId(p._id);
                          setProfileForm({
                            name: p.name || "",
                            firmName: p.firmName || "",
                            email: p.email || "",
                            phone: p.phone || "",
                            icaiMembershipNo: p.icaiMembershipNo || "",
                            gstin: p.gstin || "",
                            shareFrequency: p.shareFrequency || "MONTHLY",
                            autoSendEnabled: Boolean(p.autoSendEnabled),
                            autoSendDayOfMonth: p.autoSendDayOfMonth || 5,
                            defaultFormat: p.defaultFormat || "ZIP",
                            isDefault: Boolean(p.isDefault),
                            notes: p.notes || "",
                          });
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="ca-btn ca-btn-sm ca-btn-danger"
                        onClick={() => handleDeleteProfile(p._id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Live Data Preview */}
      {activeTab === "preview" && (
        <div className="ca-card">
          <div className="ca-card-head">
            <h2>
              <CheckCircle2 size={16} /> Live Period Data Preview ({fromDate} → {toDate})
            </h2>
            <div className="ca-pills">
              {[
                { key: "salesInvoices", label: `Sales (${(dataset.salesInvoices || []).length})` },
                { key: "purchaseBills", label: `Purchases (${(dataset.purchaseBills || []).length})` },
                { key: "expenses", label: `Expenses (${(dataset.expenses || []).length})` },
                { key: "gstr1", label: `GSTR-1 B2B (${(dataset.gstr1?.b2b || []).length})` },
                { key: "trialBalance", label: `Trial Balance (${(dataset.trialBalance?.rows || []).length})` },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={`ca-pill ${previewSection === t.key ? "active" : ""}`}
                  onClick={() => setPreviewSection(t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="ca-table-wrap">
            {previewSection === "salesInvoices" && (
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
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(dataset.salesInvoices || []).slice(0, 50).map((r) => (
                    <tr key={r._id}>
                      <td>{r.invoiceNumber}</td>
                      <td>{r.invoiceDate}</td>
                      <td>{r.customerName}</td>
                      <td>{r.customerGstNo || "-"}</td>
                      <td>{inr(r.taxableAmount)}</td>
                      <td>{inr(r.cgstAmount + r.sgstAmount + r.igstAmount)}</td>
                      <td>{inr(r.totalAmount)}</td>
                      <td>{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {previewSection === "purchaseBills" && (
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
                  {(dataset.purchaseBills || []).slice(0, 50).map((r) => (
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

            {previewSection === "expenses" && (
              <table className="ca-table">
                <thead>
                  <tr>
                    <th>Expense No</th>
                    <th>Date</th>
                    <th>Payee</th>
                    <th>Mode</th>
                    <th>Taxable</th>
                    <th>GST</th>
                    <th>Total</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(dataset.expenses || []).slice(0, 50).map((r) => (
                    <tr key={r._id}>
                      <td>{r.expenseNumber}</td>
                      <td>{r.expenseDate}</td>
                      <td>{r.payee || "-"}</td>
                      <td>{r.paymentMethod || r.paymentMode}</td>
                      <td>{inr(r.taxableTotal)}</td>
                      <td>{inr(r.taxTotal)}</td>
                      <td>{inr(r.totalAmount)}</td>
                      <td>{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {previewSection === "gstr1" && (
              <table className="ca-table">
                <thead>
                  <tr>
                    <th>Receiver GSTIN</th>
                    <th>Customer</th>
                    <th>Invoice No</th>
                    <th>Date</th>
                    <th>Taxable</th>
                    <th>CGST</th>
                    <th>SGST</th>
                    <th>IGST</th>
                  </tr>
                </thead>
                <tbody>
                  {(dataset.gstr1?.b2b || []).slice(0, 50).map((r, i) => (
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

            {previewSection === "trialBalance" && (
              <table className="ca-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Ledger Name</th>
                    <th>Group</th>
                    <th>Nature</th>
                    <th>Debit</th>
                    <th>Credit</th>
                  </tr>
                </thead>
                <tbody>
                  {(dataset.trialBalance?.rows || []).slice(0, 100).map((r, i) => (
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
      )}

      {/* TAB 5: History */}
      {activeTab === "logs" && (
        <div className="ca-card">
          <div className="ca-card-head">
            <h2>
              <History size={16} /> CA Share &amp; Export History
            </h2>
          </div>
          <div className="ca-table-wrap">
            <table className="ca-table">
              <thead>
                <tr>
                  <th>Date &amp; Time</th>
                  <th>Channel</th>
                  <th>Format</th>
                  <th>CA / Recipient</th>
                  <th>Period</th>
                  <th>Shared By</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ color: "var(--text-secondary)" }}>
                      No CA share activity recorded yet.
                    </td>
                  </tr>
                ) : (
                  logs.map((l) => (
                    <tr key={l._id}>
                      <td>{new Date(l.sharedAt || l.createdAt).toLocaleString("en-IN")}</td>
                      <td><span className="ca-badge ca-badge-blue">{l.channel}</span></td>
                      <td>{l.format}</td>
                      <td>{l.caName || l.caEmail || l.caPhone || "-"}</td>
                      <td>{l.fromDate} → {l.toDate}</td>
                      <td>{l.sharedBy || "-"}</td>
                      <td>
                        <span className={`ca-badge ${l.status === "SUCCESS" ? "ca-badge-green" : "ca-badge-red"}`}>
                          {l.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
