import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  Info,
  Mail,
  RefreshCw,
  Scale,
  Send,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";
import toast from "react-hot-toast";

import api from "../../../services/api";
import "./GstrReports.css";
import "./GstReturnPage.css";

const FY_MONTHS = [
  { m: 4, label: "Apr", q: "Q1" },
  { m: 5, label: "May", q: "Q1" },
  { m: 6, label: "Jun", q: "Q1" },
  { m: 7, label: "Jul", q: "Q2" },
  { m: 8, label: "Aug", q: "Q2" },
  { m: 9, label: "Sep", q: "Q2" },
  { m: 10, label: "Oct", q: "Q3" },
  { m: 11, label: "Nov", q: "Q3" },
  { m: 12, label: "Dec", q: "Q3" },
  { m: 1, label: "Jan", q: "Q4" },
  { m: 2, label: "Feb", q: "Q4" },
  { m: 3, label: "Mar", q: "Q4" },
];

const QUARTERS = [
  { key: "Q1", label: "Q1 (Apr–Jun)", startMonth: 4, endMonth: 6 },
  { key: "Q2", label: "Q2 (Jul–Sep)", startMonth: 7, endMonth: 9 },
  { key: "Q3", label: "Q3 (Oct–Dec)", startMonth: 10, endMonth: 12 },
  { key: "Q4", label: "Q4 (Jan–Mar)", startMonth: 1, endMonth: 3 },
];

const MAIN_TABS = [
  { key: "READINESS", label: "Filing Readiness & Status", icon: ShieldCheck },
  { key: "GSTR1", label: "GSTR-1 Tables", icon: FileSpreadsheet },
  { key: "GSTR3B", label: "GSTR-3B & Challan", icon: Scale },
  { key: "GSTR2B", label: "GSTR-2B ITC Match", icon: Upload },
  { key: "CALENDAR", label: "FY Filing Calendar", icon: CalendarCheck },
];

const GSTR1_SECTIONS = [
  { key: "B2B", label: "4A/4B B2B" },
  { key: "B2CL", label: "5 B2CL" },
  { key: "B2CS", label: "7 B2CS" },
  { key: "CDNR", label: "9B CDNR/CDNUR" },
  { key: "NIL", label: "8 Nil & Exempt" },
  { key: "HSN", label: "12 HSN Summary" },
  { key: "DOCS", label: "13 Docs Issued" },
];

const STATUS_BADGE = {
  DRAFT: { label: "Draft", className: "dl-status-created" },
  READY_FOR_CA: { label: "Ready for CA", className: "dl-status-pending" },
  SENT_TO_CA: { label: "Sent to CA", className: "dl-status-active" },
  FILED: { label: "Filed", className: "dl-status-active" },
};

const pad = (n) => String(n).padStart(2, "0");

const getCurrentFyStart = (d = new Date()) =>
  d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;

const buildFyOptions = () => {
  const cur = getCurrentFyStart();
  return [cur - 2, cur - 1, cur, cur + 1].map((y) => ({
    startYear: y,
    value: `${y}-${String(y + 1).slice(-2)}`,
    label: `FY ${y}-${String(y + 1).slice(-2)}`,
  }));
};

const monthRangeForFy = (fyStartYear, monthNum) => {
  const calYear = monthNum >= 4 ? fyStartYear : fyStartYear + 1;
  const lastDay = new Date(Date.UTC(calYear, monthNum, 0)).getUTCDate();
  return {
    fromDate: `${calYear}-${pad(monthNum)}-01`,
    toDate: `${calYear}-${pad(monthNum)}-${pad(lastDay)}`,
    periodKey: `${calYear}-${pad(monthNum)}`,
  };
};

const quarterRangeForFy = (fyStartYear, qObj) => {
  const calYear = qObj.startMonth >= 4 ? fyStartYear : fyStartYear + 1;
  const lastDay = new Date(Date.UTC(calYear, qObj.endMonth, 0)).getUTCDate();
  return {
    fromDate: `${calYear}-${pad(qObj.startMonth)}-01`,
    toDate: `${calYear}-${pad(qObj.endMonth)}-${pad(lastDay)}`,
    periodKey: `${fyStartYear}-${qObj.key}`,
  };
};

const dueDatesForPeriod = (toDate, frequency) => {
  if (!toDate) return { gstr1: "-", gstr3b: "-" };
  const [y, m] = toDate.split("-").map(Number);
  const nextMonthDate = new Date(Date.UTC(y, m, 1)); // m is 1-based so Date.UTC(y, m, 1) is 1st of next month
  const ny = nextMonthDate.getUTCFullYear();
  const nm = nextMonthDate.getUTCMonth() + 1;
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const mName = monthNames[nm - 1];
  return {
    gstr1: `${frequency === "QRMP" ? "13" : "11"} ${mName} ${ny}`,
    gstr3b: `${frequency === "QRMP" ? "22/24" : "20"} ${mName} ${ny}`,
  };
};

const rupeeFmt = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});

const money = (paise) => rupeeFmt.format((Number(paise) || 0) / 100);
const rupeesNum = (paise) => Number(((Number(paise) || 0) / 100).toFixed(2));
const signedMoney = (paise) => {
  const v = Number(paise) || 0;
  if (v === 0) return money(0);
  return `${v > 0 ? "+" : "-"}${money(Math.abs(v))}`;
};

const formatDate = (val) =>
  val
    ? new Date(val).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "-";

const triggerDownload = (filename, blob) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
};

const parseGstr2bCsvText = (csvText) => {
  const lines = String(csvText || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const parseLine = (line) => {
    const out = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = parseLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const findCol = (...candidates) =>
    headers.findIndex((h) => candidates.some((c) => h.includes(c)));

  const cGstin = findCol("gstin", "ctin");
  const cName = findCol("tradename", "supplier", "legalname", "name");
  const cInv = findCol("invoiceno", "invoicenumber", "inum", "docno");
  const cDate = findCol("invoicedate", "date", "dt");
  const cTaxable = findCol("taxable", "txval");
  const cIgst = findCol("igst", "iamt", "integrated");
  const cCgst = findCol("cgst", "camt", "central");
  const cSgst = findCol("sgst", "samt", "state");

  return lines.slice(1).map((line) => {
    const cols = parseLine(line);
    const numAt = (idx) => {
      if (idx < 0) return 0;
      const cleaned = String(cols[idx] || "0").replace(/[^0-9.-]/g, "");
      return Number(cleaned) || 0;
    };
    return {
      supplierGstin: cGstin >= 0 ? cols[cGstin] : "",
      supplierName: cName >= 0 ? cols[cName] : "",
      invoiceNumber: cInv >= 0 ? cols[cInv] : "",
      invoiceDate: cDate >= 0 ? cols[cDate] : null,
      taxableValue: numAt(cTaxable),
      igst: numAt(cIgst),
      cgst: numAt(cCgst),
      sgst: numAt(cSgst),
    };
  }).filter((r) => r.invoiceNumber || r.supplierGstin);
};

export default function GstReturnPage() {
  const navigate = useNavigate();
  const fyOptions = useMemo(() => buildFyOptions(), []);
  const now = useMemo(() => new Date(), []);

  const [fyStartYear, setFyStartYear] = useState(() => getCurrentFyStart(now));
  const [frequency, setFrequency] = useState("MONTHLY");
  const [selectedMonth, setSelectedMonth] = useState(() => now.getMonth() + 1);
  const [selectedQuarter, setSelectedQuarter] = useState(() => {
    const m = now.getMonth() + 1;
    if (m >= 4 && m <= 6) return "Q1";
    if (m >= 7 && m <= 9) return "Q2";
    if (m >= 10 && m <= 12) return "Q3";
    return "Q4";
  });

  const [mainTab, setMainTab] = useState("READINESS");
  const [g1Section, setG1Section] = useState("B2B");
  const [hsnMode, setHsnMode] = useState("ALL"); // ALL | B2B | B2C
  const [itcSource, setItcSource] = useState("LEDGERS"); // LEDGERS | BOOKS

  const [workspace, setWorkspace] = useState(null);
  const [historyRows, setHistoryRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyExport, setBusyExport] = useState(false);

  // Filing status edit form
  const [editReturnType, setEditReturnType] = useState("GSTR1");
  const [filingForm, setFilingForm] = useState({
    status: "DRAFT",
    arn: "",
    filedDate: "",
    notes: "",
  });
  const [savingFiling, setSavingFiling] = useState(false);

  // Send to CA modal
  const [showCaModal, setShowCaModal] = useState(false);
  const [caForm, setCaForm] = useState({
    caName: "",
    caEmail: "",
    returnType: "GSTR1",
    note: "",
  });
  const [sendingCa, setSendingCa] = useState(false);

  // GSTR-2B Match
  const [g2bResult, setG2bResult] = useState(null);
  const [g2bBusy, setG2bBusy] = useState(false);
  const [g2bFilter, setG2bFilter] = useState("ALL");

  const financialYear = `${fyStartYear}-${String(fyStartYear + 1).slice(-2)}`;

  const activeRange = useMemo(() => {
    if (frequency === "QRMP") {
      const qObj = QUARTERS.find((q) => q.key === selectedQuarter) || QUARTERS[0];
      return quarterRangeForFy(fyStartYear, qObj);
    }
    return monthRangeForFy(fyStartYear, selectedMonth);
  }, [fyStartYear, frequency, selectedMonth, selectedQuarter]);

  const dueDates = useMemo(
    () => dueDatesForPeriod(activeRange.toDate, frequency),
    [activeRange.toDate, frequency],
  );

  const loadWorkspace = useCallback(async () => {
    try {
      setLoading(true);
      const [wsRes, histRes] = await Promise.all([
        api.gstrReports.returnWorkspace({
          fromDate: activeRange.fromDate,
          toDate: activeRange.toDate,
          periodKey: activeRange.periodKey,
          financialYear,
          returnType: editReturnType,
        }),
        api.gstrReports.filingHistory({ financialYear }),
      ]);
      const data = wsRes?.data || null;
      setWorkspace(data);
      setHistoryRows(histRes?.data?.rows || []);

      if (data?.caProfiles?.length) {
        const defCa =
          data.caProfiles.find((c) => c.isDefault) || data.caProfiles[0];
        setCaForm((prev) => ({
          ...prev,
          caName: prev.caName || defCa.name || "",
          caEmail: prev.caEmail || defCa.email || "",
        }));
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load GST Return workspace");
    } finally {
      setLoading(false);
    }
  }, [activeRange, financialYear, editReturnType]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  // Sync filing form when switching returnType or workspace reloads
  useEffect(() => {
    const rec = workspace?.filings?.[editReturnType];
    setFilingForm({
      status: rec?.status || "DRAFT",
      arn: rec?.arn || "",
      filedDate: rec?.filedDate ? String(rec.filedDate).slice(0, 10) : "",
      notes: rec?.notes || "",
    });
  }, [workspace, editReturnType]);

  const historyByPeriod = useMemo(() => {
    const map = {};
    for (const row of historyRows) {
      if (!map[row.periodKey]) map[row.periodKey] = {};
      map[row.periodKey][row.returnType] = row;
    }
    return map;
  }, [historyRows]);

  const handleDownloadCaExcel = async () => {
    try {
      setBusyExport(true);
      const res = await api.gstrReports.downloadCaExcel({
        fromDate: activeRange.fromDate,
        toDate: activeRange.toDate,
      });
      triggerDownload(
        `CA_GST_Return_${activeRange.periodKey}.xlsx`,
        res.data instanceof Blob ? res.data : new Blob([res.data]),
      );
      toast.success("CA GST Return Excel downloaded");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Unable to download CA Excel");
    } finally {
      setBusyExport(false);
    }
  };

  const handleDownloadPortalJson = async () => {
    if (!workspace?.gstr1?.canGeneratePortalJson) {
      toast.error("Select Monthly frequency (single calendar month) to generate GSTR-1 Portal JSON");
      return;
    }
    try {
      setBusyExport(true);
      const res = await api.gstrReports.gstr1({
        fromDate: activeRange.fromDate,
        toDate: activeRange.toDate,
        format: "json",
      });
      const portal = res?.data?.portal;
      if (!portal) throw new Error("Server returned empty GSTR-1 JSON");
      triggerDownload(
        `GSTR1_Portal_${activeRange.periodKey}.json`,
        new Blob([JSON.stringify(portal, null, 2)], {
          type: "application/json;charset=utf-8;",
        }),
      );
      toast.success("GSTR-1 Portal JSON ready for GST Portal / Offline Tool");
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to export Portal JSON");
    } finally {
      setBusyExport(false);
    }
  };

  const handleSaveFiling = async (e) => {
    e.preventDefault();
    try {
      setSavingFiling(true);
      await api.gstrReports.saveFilingStatus({
        returnType: editReturnType,
        periodKey: activeRange.periodKey,
        financialYear,
        fromDate: activeRange.fromDate,
        toDate: activeRange.toDate,
        filingFrequency: frequency,
        status: filingForm.status,
        arn: filingForm.arn,
        filedDate: filingForm.filedDate || null,
        notes: filingForm.notes,
        lastSnapshot: {
          taxablePaise: workspace?.gstr1?.summary?.taxablePaise || 0,
          outputTaxPaise: workspace?.gstr1?.summary?.totalTaxPaise || 0,
          cashPayablePaise: workspace?.gstr3b?.totals?.cashPaise || 0,
        },
      });
      toast.success(`${editReturnType} filing status saved`);
      loadWorkspace();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save filing status");
    } finally {
      setSavingFiling(false);
    }
  };

  const handleSendToCa = async (e) => {
    e.preventDefault();
    if (!caForm.caEmail.trim()) {
      toast.error("Please enter CA email address");
      return;
    }
    try {
      setSendingCa(true);
      await api.gstrReports.sendToCa({
        fromDate: activeRange.fromDate,
        toDate: activeRange.toDate,
        periodKey: activeRange.periodKey,
        financialYear,
        returnType: caForm.returnType,
        caName: caForm.caName,
        caEmail: caForm.caEmail,
        note: caForm.note,
      });
      toast.success(`CA GST Return Pack sent to ${caForm.caEmail}`);
      setShowCaModal(false);
      loadWorkspace();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to email CA");
    } finally {
      setSendingCa(false);
    }
  };

  const handleUpload2bFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setG2bBusy(true);
      const text = await file.text();
      const portalData = file.name.toLowerCase().endsWith(".csv")
        ? parseGstr2bCsvText(text)
        : JSON.parse(text);
      const res = await api.gstrReports.reconcileGstr2b({
        fromDate: activeRange.fromDate,
        toDate: activeRange.toDate,
        portalData,
      });
      setG2bResult(res?.data || null);
      toast.success("GSTR-2B reconciliation complete");
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Invalid GSTR-2B file");
    } finally {
      setG2bBusy(false);
    }
  };

  const g1 = workspace?.gstr1;
  const g3 = workspace?.gstr3b;
  const checks = workspace?.validation?.checks || [];
  const errCount = workspace?.validation?.errorCount || 0;
  const warnCount = workspace?.validation?.warningCount || 0;

  const activePayable =
    itcSource === "BOOKS" ? g3?.booksPayable || [] : g3?.payable || [];
  const activeTotals =
    itcSource === "BOOKS" ? g3?.booksTotals || {} : g3?.totals || {};

  const hsnRows =
    hsnMode === "B2B"
      ? g1?.hsnB2B || []
      : hsnMode === "B2C"
        ? g1?.hsnB2C || []
        : g1?.hsn || [];

  const gstr1StatusRec = workspace?.filings?.GSTR1;
  const gstr3bStatusRec = workspace?.filings?.GSTR3B;

  const nEd = g1?.nilExempt?.detailed || {};
  const nilRows = [
    { label: "Inter-State supplies to Registered persons", data: nEd.interRegistered },
    { label: "Intra-State supplies to Registered persons", data: nEd.intraRegistered },
    { label: "Inter-State supplies to Unregistered persons", data: nEd.interUnregistered },
    { label: "Intra-State supplies to Unregistered persons", data: nEd.intraUnregistered },
  ];

  const docRowsBySection =
    g1Section === "B2B"
      ? g1?.b2b || []
      : g1Section === "B2CL"
        ? g1?.b2cl || []
        : g1Section === "CDNR"
          ? [...(g1?.cdnr || []), ...(g1?.cdnur || [])]
          : [];

  return (
    <div className="data-list gst-ret-page">
      <div className="dl-header">
        <div className="dl-header-content">
          <h1>GST Return (CA Filing Desk)</h1>
          <p>
            Complete GSTR-1, GSTR-3B, GSTR-2B ITC Match, Table 8/12/13, and CA
            Filing Exports
          </p>
          <div className="gst-ret-badges">
            <span className={`gst-ret-pill ${workspace?.seller?.gstin ? "ok" : "warn"}`}>
              GSTIN: {workspace?.seller?.gstin || "Not configured"}
            </span>
            {workspace?.seller?.stateCode && (
              <span className="gst-ret-pill">
                State Code: {workspace.seller.stateCode} ({workspace.seller.state || "India"})
              </span>
            )}
            <span className="gst-ret-pill">
              Period: {activeRange.fromDate} to {activeRange.toDate}
            </span>
            <span className="gst-ret-pill">
              Due: GSTR-1 {dueDates.gstr1} · GSTR-3B {dueDates.gstr3b}
            </span>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="form-button form-button-secondary"
            onClick={() => navigate("/gst-tax/reports")}
          >
            Classic GSTR View
          </button>

          <button
            type="button"
            className="form-button form-button-secondary"
            onClick={handleDownloadPortalJson}
            disabled={busyExport || loading || !g1?.canGeneratePortalJson}
            title={
              g1?.canGeneratePortalJson
                ? "Download GST Portal Offline Tool JSON"
                : "Available in Monthly mode"
            }
          >
            <FileJson size={14} />
            GSTR-1 JSON
          </button>

          <button
            type="button"
            className="form-button form-button-secondary"
            onClick={handleDownloadCaExcel}
            disabled={busyExport || loading}
          >
            <Download size={14} />
            {busyExport ? "Building..." : "CA Excel (.xlsx)"}
          </button>

          <button
            type="button"
            className="so-primary-button dl-add-button"
            onClick={() => setShowCaModal(true)}
            disabled={loading}
          >
            <Send size={14} />
            Send to CA
          </button>
        </div>
      </div>

      {/* FY & Month / Quarter Selector */}
      <div className="dl-card">
        <div className="gst-ret-controls">
          <div className="gst-ret-controls-left">
            <select
              className="gst-ret-select"
              value={fyStartYear}
              onChange={(e) => setFyStartYear(Number(e.target.value))}
            >
              {fyOptions.map((fy) => (
                <option key={fy.value} value={fy.startYear}>
                  {fy.label}
                </option>
              ))}
            </select>

            <div className="dl-quick-filters" style={{ margin: 0 }}>
              <button
                type="button"
                className={frequency === "MONTHLY" ? "active" : ""}
                onClick={() => setFrequency("MONTHLY")}
              >
                Monthly Filing
              </button>
              <button
                type="button"
                className={frequency === "QRMP" ? "active" : ""}
                onClick={() => setFrequency("QRMP")}
              >
                Quarterly (QRMP)
              </button>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span
              className={`dl-status ${
                STATUS_BADGE[gstr1StatusRec?.status || "DRAFT"]?.className
              }`}
            >
              <span className="dl-status-dot" />
              GSTR-1: {STATUS_BADGE[gstr1StatusRec?.status || "DRAFT"]?.label}
            </span>
            <span
              className={`dl-status ${
                STATUS_BADGE[gstr3bStatusRec?.status || "DRAFT"]?.className
              }`}
            >
              <span className="dl-status-dot" />
              GSTR-3B: {STATUS_BADGE[gstr3bStatusRec?.status || "DRAFT"]?.label}
            </span>
            <button
              type="button"
              className="gr-refresh"
              onClick={loadWorkspace}
              disabled={loading}
            >
              <RefreshCw size={13} className={loading ? "dl-refresh-icon-spin" : undefined} />
              Refresh
            </button>
          </div>
        </div>

        {frequency === "MONTHLY" ? (
          <div className="gst-ret-months">
            {FY_MONTHS.map((mObj) => {
              const r = monthRangeForFy(fyStartYear, mObj.m);
              const rec = historyByPeriod[r.periodKey];
              const st = rec?.GSTR3B?.status || rec?.GSTR1?.status || "DRAFT";
              return (
                <button
                  key={mObj.m}
                  type="button"
                  className={`gst-ret-month-btn ${selectedMonth === mObj.m ? "active" : ""}`}
                  onClick={() => setSelectedMonth(mObj.m)}
                >
                  <span>{mObj.label}</span>
                  <span className={`gst-ret-dot ${st}`} title={st} />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="gst-ret-months quarterly">
            {QUARTERS.map((qObj) => {
              const r = quarterRangeForFy(fyStartYear, qObj);
              const rec = historyByPeriod[r.periodKey];
              const st = rec?.GSTR3B?.status || rec?.GSTR1?.status || "DRAFT";
              return (
                <button
                  key={qObj.key}
                  type="button"
                  className={`gst-ret-month-btn ${selectedQuarter === qObj.key ? "active" : ""}`}
                  onClick={() => setSelectedQuarter(qObj.key)}
                >
                  <span>{qObj.label}</span>
                  <span className={`gst-ret-dot ${st}`} title={st} />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* KPI Strip */}
      <div className="gr-cards" style={{ marginBottom: 0 }}>
        <div className="gr-card">
          <div className="gr-card-icon">
            <TrendingUp size={19} />
          </div>
          <div className="gr-card-body">
            <span className="gr-card-label">Outward Taxable &amp; Tax</span>
            <span className="gr-card-value">{money(g1?.summary?.totalTaxPaise)}</span>
            <span className="gr-card-note">
              Taxable {money(g1?.summary?.taxablePaise)} · {g1?.summary?.invoiceCount || 0} Inv /{" "}
              {g1?.summary?.creditNoteCount || 0} CN
            </span>
          </div>
        </div>

        <div className="gr-card">
          <div className="gr-card-icon">
            <TrendingDown size={19} />
          </div>
          <div className="gr-card-body">
            <span className="gr-card-label">Eligible Input ITC</span>
            <span className="gr-card-value">
              {money(
                (g3?.totals?.itcPaise || 0) > 0
                  ? g3?.totals?.itcPaise
                  : g3?.booksItc?.netItc?.totalPaise,
              )}
            </span>
            <span className="gr-card-note">
              Ledger: {money(g3?.totals?.itcPaise)} · Books: {money(g3?.booksItc?.netItc?.totalPaise)}
            </span>
          </div>
        </div>

        <div className="gr-card">
          <div className="gr-card-icon">
            <Scale size={19} />
          </div>
          <div className="gr-card-body">
            <span className="gr-card-label">Cash Tax Payable (3B)</span>
            <span className="gr-card-value">
              {money(
                (activeTotals?.cashPaise || 0) > 0
                  ? activeTotals?.cashPaise
                  : activeTotals?.carryForwardPaise,
              )}
            </span>
            <span className="gr-card-note">
              {(activeTotals?.cashPaise || 0) > 0
                ? "Challan PMT-06 payable"
                : "ITC credit carried forward"}
            </span>
          </div>
        </div>

        <div className="gr-card">
          <div className="gr-card-icon">
            {errCount > 0 ? <ShieldAlert size={19} /> : <ShieldCheck size={19} />}
          </div>
          <div className="gr-card-body">
            <span className="gr-card-label">CA Pre-Filing Audit</span>
            <span className="gr-card-value">
              {errCount === 0 && warnCount === 0
                ? "Ready"
                : `${errCount} Err · ${warnCount} Warn`}
            </span>
            <span className="gr-card-note">Click Readiness tab for details</span>
          </div>
        </div>
      </div>

      {/* Main Workspace Tabs */}
      <div className="gst-ret-tabs">
        {MAIN_TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              className={mainTab === t.key ? "active" : ""}
              onClick={() => setMainTab(t.key)}
            >
              <Icon size={15} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: READINESS & STATUS */}
      {mainTab === "READINESS" && (
        <div className="gst-ret-two">
          <div className="dl-card">
            <div className="gr-block-title">
              <h3>CA Pre-Filing Validation Checklist</h3>
              <p>Verify GSTIN, HSN codes, Place of Supply, and Draft documents before generating JSON</p>
            </div>
            <div className="gst-ret-check-list">
              {checks.map((chk) => (
                <div key={chk.key} className={`gst-ret-check-item ${chk.severity}`}>
                  <div className="gst-ret-check-main">
                    {chk.severity === "OK" ? (
                      <CheckCircle2 size={18} color="#16a34a" style={{ flexShrink: 0, marginTop: 2 }} />
                    ) : chk.severity === "ERROR" ? (
                      <ShieldAlert size={18} color="#dc2626" style={{ flexShrink: 0, marginTop: 2 }} />
                    ) : chk.severity === "WARN" ? (
                      <AlertTriangle size={18} color="#d97706" style={{ flexShrink: 0, marginTop: 2 }} />
                    ) : (
                      <Info size={18} color="#2563eb" style={{ flexShrink: 0, marginTop: 2 }} />
                    )}
                    <div>
                      <div className="gst-ret-check-title">{chk.label}</div>
                      <div className="gst-ret-check-detail">{chk.detail}</div>
                      {chk.items?.length > 0 && (
                        <div className="gst-ret-check-samples">{chk.items.join(" · ")}</div>
                      )}
                    </div>
                  </div>
                  {chk.key === "TAX_RECON" && chk.count > 0 && (
                    <button
                      type="button"
                      className="form-button form-button-secondary"
                      onClick={() => navigate("/gst-tax/configuration")}
                    >
                      <Settings2 size={13} /> Map
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="dl-card">
            <div className="gr-block-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <div>
                <h3>Filing Status &amp; ARN Tracker</h3>
                <p>Track portal filing or CA submission for {activeRange.periodKey}</p>
              </div>
              <div className="dl-quick-filters" style={{ margin: 0 }}>
                {["GSTR1", "GSTR3B"].map((rt) => (
                  <button
                    key={rt}
                    type="button"
                    className={editReturnType === rt ? "active" : ""}
                    onClick={() => setEditReturnType(rt)}
                  >
                    {rt}
                  </button>
                ))}
              </div>
            </div>

            <form className="gst-ret-form-grid" onSubmit={handleSaveFiling}>
              <div className="gst-ret-field">
                <label>Filing Status</label>
                <select
                  value={filingForm.status}
                  onChange={(e) =>
                    setFilingForm((p) => ({ ...p, status: e.target.value }))
                  }
                >
                  <option value="DRAFT">Draft (Preparing)</option>
                  <option value="READY_FOR_CA">Ready for CA Review</option>
                  <option value="SENT_TO_CA">Sent to CA</option>
                  <option value="FILED">Filed on GST Portal</option>
                </select>
              </div>

              <div className="gst-ret-field">
                <label>Filed Date</label>
                <input
                  type="date"
                  value={filingForm.filedDate}
                  onChange={(e) =>
                    setFilingForm((p) => ({ ...p, filedDate: e.target.value }))
                  }
                />
              </div>

              <div className="gst-ret-field full">
                <label>GST Portal ARN (Acknowledgement Reference No.)</label>
                <input
                  type="text"
                  placeholder="e.g. AA2912260123456"
                  value={filingForm.arn}
                  onChange={(e) =>
                    setFilingForm((p) => ({ ...p, arn: e.target.value.toUpperCase() }))
                  }
                />
              </div>

              <div className="gst-ret-field full">
                <label>CA Notes / Challan Reference</label>
                <textarea
                  rows={3}
                  placeholder="Add PMT-06 challan details or CA instructions..."
                  value={filingForm.notes}
                  onChange={(e) =>
                    setFilingForm((p) => ({ ...p, notes: e.target.value }))
                  }
                />
              </div>

              <div className="gst-ret-field full" style={{ display: "flex", flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
                <button
                  type="submit"
                  className="so-primary-button"
                  disabled={savingFiling}
                >
                  {savingFiling ? "Saving..." : `Save ${editReturnType} Status`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: GSTR-1 TABLES */}
      {mainTab === "GSTR1" && (
        <div className="dl-card">
          <div className="gr-block-title" style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
            <div>
              <h3>GSTR-1 Outward Supplies ({activeRange.fromDate} to {activeRange.toDate})</h3>
              <p>Includes GST Portal Tables 4, 5, 7, 8 (Nil/Exempt), 9B (CDNR), 12 (HSN B2B/B2C), and 13 (Docs Issued)</p>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="form-button form-button-secondary"
                onClick={handleDownloadPortalJson}
                disabled={!g1?.canGeneratePortalJson || busyExport}
              >
                <FileJson size={14} /> Portal JSON
              </button>
              <button
                type="button"
                className="form-button form-button-primary"
                onClick={handleDownloadCaExcel}
                disabled={busyExport}
              >
                <Download size={14} /> CA Working Excel
              </button>
            </div>
          </div>

          <div className="dl-quick-filters" style={{ padding: "12px 18px 0" }}>
            {GSTR1_SECTIONS.map((s) => {
              const cnt =
                s.key === "CDNR"
                  ? (g1?.sectionCounts?.CDNR || 0) + (g1?.sectionCounts?.CDNUR || 0)
                  : s.key === "NIL"
                    ? 4
                    : s.key === "DOCS"
                      ? g1?.docsIssued?.length || 0
                      : g1?.sectionCounts?.[s.key] || 0;
              return (
                <button
                  key={s.key}
                  type="button"
                  className={g1Section === s.key ? "active" : ""}
                  onClick={() => setG1Section(s.key)}
                >
                  {s.label}
                  <span className="dl-quick-count">{cnt}</span>
                </button>
              );
            })}
          </div>

          {(g1Section === "B2B" || g1Section === "B2CL" || g1Section === "CDNR") && (
            <div className="dl-table-wrapper" style={{ padding: "12px 18px 18px" }}>
              <table className="dl-table gr-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Doc No.</th>
                    <th>Customer</th>
                    <th>GSTIN</th>
                    <th>Place of Supply</th>
                    <th className="gr-num">Taxable</th>
                    <th className="gr-num">IGST</th>
                    <th className="gr-num">CGST</th>
                    <th className="gr-num">SGST</th>
                    <th className="gr-num">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {docRowsBySection.length === 0 ? (
                    <tr>
                      <td colSpan={10} style={{ textAlign: "center", padding: 24, color: "#64748b" }}>
                        No records in this table for {activeRange.periodKey}.
                      </td>
                    </tr>
                  ) : (
                    docRowsBySection.map((r, i) => (
                      <tr key={`${r.documentNumber}-${i}`}>
                        <td>{formatDate(r.documentDate)}</td>
                        <td>
                          <strong>{r.documentNumber}</strong>
                          {r.sourceInvoiceNumber && (
                            <span style={{ display: "block", fontSize: 11, color: "#64748b" }}>
                              Ref: {r.sourceInvoiceNumber}
                            </span>
                          )}
                        </td>
                        <td>{r.customerName || "-"}</td>
                        <td>{r.gstin || "-"}</td>
                        <td>{r.placeOfSupply || "-"}</td>
                        <td className="gr-num">{money(r.taxablePaise)}</td>
                        <td className="gr-num">{money(r.igstPaise)}</td>
                        <td className="gr-num">{money(r.cgstPaise)}</td>
                        <td className="gr-num">{money(r.sgstPaise)}</td>
                        <td className="gr-num"><strong>{money(r.totalPaise)}</strong></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {g1Section === "B2CS" && (
            <div className="dl-table-wrapper" style={{ padding: "12px 18px 18px" }}>
              <table className="dl-table gr-table">
                <thead>
                  <tr>
                    <th>Place of Supply</th>
                    <th className="gr-num">GST Rate</th>
                    <th className="gr-num">Taxable Value</th>
                    <th className="gr-num">IGST</th>
                    <th className="gr-num">CGST</th>
                    <th className="gr-num">SGST</th>
                    <th className="gr-num">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(g1?.b2cs || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: "center", padding: 24, color: "#64748b" }}>
                        No B2C Small entries in this period.
                      </td>
                    </tr>
                  ) : (
                    g1.b2cs.map((r, i) => (
                      <tr key={`${r.placeOfSupply}-${r.gstRate}-${i}`}>
                        <td><strong>{r.placeOfSupply}</strong></td>
                        <td className="gr-num">{r.gstRate}%</td>
                        <td className="gr-num">{money(r.taxablePaise)}</td>
                        <td className="gr-num">{money(r.igstPaise)}</td>
                        <td className="gr-num">{money(r.cgstPaise)}</td>
                        <td className="gr-num">{money(r.sgstPaise)}</td>
                        <td className="gr-num"><strong>{money(r.totalPaise)}</strong></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {g1Section === "NIL" && (
            <div className="dl-table-wrapper" style={{ padding: "12px 18px 18px" }}>
              <table className="dl-table gr-table">
                <thead>
                  <tr>
                    <th>Supply Nature (Table 8)</th>
                    <th className="gr-num">Nil Rated Supplies</th>
                    <th className="gr-num">Exempted Supplies</th>
                    <th className="gr-num">Non-GST Supplies</th>
                  </tr>
                </thead>
                <tbody>
                  {nilRows.map((row) => (
                    <tr key={row.label}>
                      <td><strong>{row.label}</strong></td>
                      <td className="gr-num">{money(row.data?.nilPaise)}</td>
                      <td className="gr-num">{money(row.data?.exemptPaise)}</td>
                      <td className="gr-num">{money(row.data?.nonGstPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {g1Section === "HSN" && (
            <div style={{ padding: "12px 18px 18px" }}>
              <div className="dl-quick-filters" style={{ marginBottom: 12 }}>
                {[
                  { key: "ALL", label: "Combined HSN (Table 12)" },
                  { key: "B2B", label: `B2B HSN (${g1?.hsnB2B?.length || 0})` },
                  { key: "B2C", label: `B2C HSN (${g1?.hsnB2C?.length || 0})` },
                ].map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    className={hsnMode === m.key ? "active" : ""}
                    onClick={() => setHsnMode(m.key)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <div className="dl-table-wrapper">
                <table className="dl-table gr-table">
                  <thead>
                    <tr>
                      <th>HSN / SAC</th>
                      <th>Description</th>
                      <th>UQC</th>
                      <th className="gr-num">Qty</th>
                      <th className="gr-num">Rate</th>
                      <th className="gr-num">Taxable</th>
                      <th className="gr-num">IGST</th>
                      <th className="gr-num">CGST</th>
                      <th className="gr-num">SGST</th>
                      <th className="gr-num">Total Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hsnRows.length === 0 ? (
                      <tr>
                        <td colSpan={10} style={{ textAlign: "center", padding: 24, color: "#64748b" }}>
                          No HSN rows for this selection.
                        </td>
                      </tr>
                    ) : (
                      hsnRows.map((r, i) => (
                        <tr key={`${r.hsnSacCode}-${r.unit}-${r.gstRate}-${i}`}>
                          <td><strong>{r.hsnSacCode}</strong></td>
                          <td>{r.description || "-"}</td>
                          <td>{r.unit}</td>
                          <td className="gr-num">{r.quantity}</td>
                          <td className="gr-num">{r.gstRate}%</td>
                          <td className="gr-num">{money(r.taxablePaise)}</td>
                          <td className="gr-num">{money(r.igstPaise)}</td>
                          <td className="gr-num">{money(r.cgstPaise)}</td>
                          <td className="gr-num">{money(r.sgstPaise)}</td>
                          <td className="gr-num"><strong>{money(r.totalPaise)}</strong></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {g1Section === "DOCS" && (
            <div className="dl-table-wrapper" style={{ padding: "12px 18px 18px" }}>
              <table className="dl-table gr-table">
                <thead>
                  <tr>
                    <th>Nature of Document (Table 13)</th>
                    <th>Sr. No. From</th>
                    <th>Sr. No. To</th>
                    <th className="gr-num">Total Number</th>
                    <th className="gr-num">Cancelled</th>
                    <th className="gr-num">Net Issued</th>
                  </tr>
                </thead>
                <tbody>
                  {(g1?.docsIssued || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: "center", padding: 24, color: "#64748b" }}>
                        No documents issued in this period.
                      </td>
                    </tr>
                  ) : (
                    g1.docsIssued.map((d) => (
                      <tr key={d.natureOfDocument}>
                        <td><strong>{d.natureOfDocument}</strong></td>
                        <td>{d.srNoFrom}</td>
                        <td>{d.srNoTo}</td>
                        <td className="gr-num">{d.totalNumber}</td>
                        <td className="gr-num">{d.cancelledCount}</td>
                        <td className="gr-num"><strong>{d.netIssued}</strong></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: GSTR-3B */}
      {mainTab === "GSTR3B" && g3 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="dl-card gr-block" style={{ marginBottom: 0 }}>
            <div className="gr-block-title" style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
              <div>
                <h3>Table 4 — Eligible ITC Comparison (Ledgers vs Purchase Bills)</h3>
                <p>Switch set-off simulation between Mapped Input Tax Ledgers and Posted Purchase Bills</p>
              </div>
              <div className="dl-quick-filters" style={{ margin: 0 }}>
                <button
                  type="button"
                  className={itcSource === "LEDGERS" ? "active" : ""}
                  onClick={() => setItcSource("LEDGERS")}
                >
                  Use Input Ledgers
                </button>
                <button
                  type="button"
                  className={itcSource === "BOOKS" ? "active" : ""}
                  onClick={() => setItcSource("BOOKS")}
                >
                  Use Purchase Bills (Books)
                </button>
              </div>
            </div>

            <div className="dl-table-wrapper">
              <table className="dl-table gr-table">
                <thead>
                  <tr>
                    <th>ITC Source</th>
                    <th className="gr-num">IGST</th>
                    <th className="gr-num">CGST</th>
                    <th className="gr-num">SGST</th>
                    <th className="gr-num">Total ITC</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Input Tax Ledgers (Net of reversals)</strong></td>
                    <td className="gr-num">{money(g3.itc?.igstPaise)}</td>
                    <td className="gr-num">{money(g3.itc?.cgstPaise)}</td>
                    <td className="gr-num">{money(g3.itc?.sgstPaise)}</td>
                    <td className="gr-num"><strong>{money(g3.itc?.totalPaise)}</strong></td>
                  </tr>
                  <tr>
                    <td>
                      <strong>Purchase Bills Gross ITC</strong>{" "}
                      <span style={{ fontSize: 11, color: "#64748b" }}>
                        ({g3.booksItc?.purchaseBillCount || 0} bills)
                      </span>
                    </td>
                    <td className="gr-num">{money(g3.booksItc?.grossItc?.igstPaise)}</td>
                    <td className="gr-num">{money(g3.booksItc?.grossItc?.cgstPaise)}</td>
                    <td className="gr-num">{money(g3.booksItc?.grossItc?.sgstPaise)}</td>
                    <td className="gr-num">{money(g3.booksItc?.grossItc?.totalPaise)}</td>
                  </tr>
                  <tr>
                    <td>
                      <strong>Less: Purchase Returns / Debit Notes</strong>{" "}
                      <span style={{ fontSize: 11, color: "#64748b" }}>
                        ({g3.booksItc?.purchaseReturnCount || 0} returns)
                      </span>
                    </td>
                    <td className="gr-num">-{money(g3.booksItc?.reversedItc?.igstPaise)}</td>
                    <td className="gr-num">-{money(g3.booksItc?.reversedItc?.cgstPaise)}</td>
                    <td className="gr-num">-{money(g3.booksItc?.reversedItc?.sgstPaise)}</td>
                    <td className="gr-num">-{money(g3.booksItc?.reversedItc?.totalPaise)}</td>
                  </tr>
                  <tr className="gr-total-row">
                    <td>Net Purchase Register ITC</td>
                    <td className="gr-num">{money(g3.booksItc?.netItc?.igstPaise)}</td>
                    <td className="gr-num">{money(g3.booksItc?.netItc?.cgstPaise)}</td>
                    <td className="gr-num">{money(g3.booksItc?.netItc?.sgstPaise)}</td>
                    <td className="gr-num">{money(g3.booksItc?.netItc?.totalPaise)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="dl-card gr-block" style={{ marginBottom: 0 }}>
            <div className="gr-block-title">
              <h3>Table 6.1 — Payment of Tax &amp; Challan PMT-06 ({itcSource === "BOOKS" ? "Books ITC" : "Ledger ITC"})</h3>
              <p>Rule 88A Set-off: IGST first (against IGST, CGST, SGST), then CGST and SGST</p>
            </div>
            <div className="dl-table-wrapper">
              <table className="dl-table gr-table">
                <thead>
                  <tr>
                    <th>Tax Head</th>
                    <th className="gr-num">Liability</th>
                    <th className="gr-num">Paid via IGST</th>
                    <th className="gr-num">Paid via CGST</th>
                    <th className="gr-num">Paid via SGST</th>
                    <th className="gr-num">Cash Payable</th>
                    <th className="gr-num">ITC C/F</th>
                  </tr>
                </thead>
                <tbody>
                  {activePayable.map((r) => (
                    <tr key={r.taxHead}>
                      <td><strong>{r.taxHead}</strong></td>
                      <td className="gr-num">{money(r.outputPaise)}</td>
                      <td className="gr-num">{money(r.paidFromIgstPaise)}</td>
                      <td className="gr-num">{money(r.paidFromCgstPaise)}</td>
                      <td className="gr-num">{money(r.paidFromSgstPaise)}</td>
                      <td className="gr-num"><strong>{money(r.cashPaise)}</strong></td>
                      <td className="gr-num">{money(r.carryForwardPaise)}</td>
                    </tr>
                  ))}
                  <tr className="gr-total-row">
                    <td>Total</td>
                    <td className="gr-num">{money(activeTotals.outputPaise)}</td>
                    <td className="gr-num" colSpan={3}>{money(activeTotals.utilisedPaise)} ITC utilised</td>
                    <td className="gr-num">{money(activeTotals.cashPaise)}</td>
                    <td className="gr-num">{money(activeTotals.carryForwardPaise)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="dl-card gr-block" style={{ marginBottom: 0 }}>
            <div className="gr-block-title">
              <h3>Table 5 — Values of Exempt, Nil-rated &amp; Non-GST Inward Supplies</h3>
              <p>Zero-rated / exempt purchase items in this period</p>
            </div>
            <div className="dl-table-wrapper">
              <table className="dl-table gr-table">
                <thead>
                  <tr>
                    <th>Nature of Inward Supplies</th>
                    <th className="gr-num">Inter-State</th>
                    <th className="gr-num">Intra-State</th>
                    <th className="gr-num">Total</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Exempt / Nil rated inward supplies</strong></td>
                    <td className="gr-num">{money(g3.inwardExempt?.interStatePaise)}</td>
                    <td className="gr-num">{money(g3.inwardExempt?.intraStatePaise)}</td>
                    <td className="gr-num"><strong>{money(g3.inwardExempt?.totalPaise)}</strong></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: GSTR-2B MATCH */}
      {mainTab === "GSTR2B" && (
        <div className="dl-card">
          <div className="gr-block-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div>
              <h3>GSTR-2B vs Purchase Register ITC Reconciliation</h3>
              <p>Upload GSTR-2B JSON (GST Portal) or CSV (ClearTax/Excel export) for {activeRange.fromDate} to {activeRange.toDate}</p>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <label
                className="form-button form-button-primary"
                style={{ cursor: g2bBusy ? "not-allowed" : "pointer" }}
              >
                <Upload size={14} />
                <span>{g2bBusy ? "Matching..." : "Upload 2B JSON / CSV"}</span>
                <input
                  type="file"
                  accept=".json,.csv,application/json,text/csv"
                  hidden
                  onChange={handleUpload2bFile}
                />
              </label>

              <button
                type="button"
                className="form-button form-button-secondary"
                disabled={g2bBusy}
                onClick={async () => {
                  try {
                    setG2bBusy(true);
                    const res = await api.gstrReports.reconcileGstr2b({
                      fromDate: activeRange.fromDate,
                      toDate: activeRange.toDate,
                      portalData: [],
                    });
                    setG2bResult(res?.data || null);
                  } catch (err) {
                    toast.error(err?.response?.data?.message || "Failed to load purchase bills");
                  } finally {
                    setG2bBusy(false);
                  }
                }}
              >
                <RefreshCw size={14} /> Check Books Only
              </button>
            </div>
          </div>

          {g2bResult?.summary && (
            <div style={{ padding: "14px 18px" }}>
              <div className="gr-cards" style={{ marginBottom: 14 }}>
                <div className="gr-card">
                  <div className="gr-card-body">
                    <span className="gr-card-label">Matched</span>
                    <span className="gr-card-value">{g2bResult.summary.matchedCount}</span>
                    <span className="gr-card-note">Safe ITC {money(g2bResult.summary.matchedItcPaise)}</span>
                  </div>
                </div>
                <div className="gr-card">
                  <div className="gr-card-body">
                    <span className="gr-card-label">Mismatch</span>
                    <span className="gr-card-value">{g2bResult.summary.mismatchCount}</span>
                    <span className="gr-card-note">Tax / taxable difference</span>
                  </div>
                </div>
                <div className="gr-card">
                  <div className="gr-card-body">
                    <span className="gr-card-label">Missing in Books</span>
                    <span className="gr-card-value">{g2bResult.summary.missingInBooksCount}</span>
                    <span className="gr-card-note">In 2B, enter bill to claim</span>
                  </div>
                </div>
                <div className="gr-card">
                  <div className="gr-card-body">
                    <span className="gr-card-label">Missing in GSTR-2B</span>
                    <span className="gr-card-value">{g2bResult.summary.missingIn2bCount}</span>
                    <span className="gr-card-note">At-risk ITC {money(g2bResult.summary.atRiskItcPaise)}</span>
                  </div>
                </div>
              </div>

              <div className="dl-quick-filters" style={{ marginBottom: 10 }}>
                {[
                  { key: "ALL", label: "All" },
                  { key: "MATCHED", label: "Matched" },
                  { key: "MISMATCH", label: "Mismatch" },
                  { key: "MISSING_IN_BOOKS", label: "Missing in Books" },
                  { key: "MISSING_IN_2B", label: "Missing in 2B" },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    className={g2bFilter === f.key ? "active" : ""}
                    onClick={() => setG2bFilter(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="dl-table-wrapper">
                <table className="dl-table gr-table">
                  <thead>
                    <tr>
                      <th>Status</th>
                      <th>Supplier &amp; GSTIN</th>
                      <th>Invoice No.</th>
                      <th className="gr-num">Books ITC</th>
                      <th className="gr-num">GSTR-2B ITC</th>
                      <th className="gr-num">Difference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(g2bResult.rows || [])
                      .filter((r) => g2bFilter === "ALL" || r.status === g2bFilter)
                      .map((r, idx) => (
                        <tr key={`${r.invoiceNumber}-${idx}`}>
                          <td>
                            <span
                              className={`dl-status ${
                                r.status === "MATCHED"
                                  ? "dl-status-active"
                                  : r.status === "MISMATCH"
                                    ? "dl-status-pending"
                                    : "dl-status-cancelled"
                              }`}
                            >
                              <span className="dl-status-dot" />
                              {r.status.replace(/_/g, " ")}
                            </span>
                          </td>
                          <td>
                            <strong>{r.supplierName}</strong>
                            <span style={{ display: "block", fontSize: 11, color: "#64748b" }}>
                              {r.supplierGstin}
                            </span>
                          </td>
                          <td>
                            <strong>{r.invoiceNumber}</strong>
                            {r.billNumber && (
                              <span style={{ display: "block", fontSize: 11, color: "#64748b" }}>
                                {r.billNumber}
                              </span>
                            )}
                          </td>
                          <td className="gr-num">{money(r.booksItcPaise)}</td>
                          <td className="gr-num">{money(r.portalItcPaise)}</td>
                          <td className="gr-num">{signedMoney(r.differencePaise)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: FY FILING CALENDAR */}
      {mainTab === "CALENDAR" && (
        <div className="dl-card">
          <div className="gr-block-title">
            <h3>FY {financialYear} Return Filing Tracker</h3>
            <p>Click any month to inspect its return tables, download Excel/JSON, or update ARN</p>
          </div>
          <div className="dl-table-wrapper" style={{ padding: "12px 18px 18px" }}>
            <table className="dl-table gr-table">
              <thead>
                <tr>
                  <th>Return Period</th>
                  <th>GSTR-1 Due Date</th>
                  <th>GSTR-1 Status &amp; ARN</th>
                  <th>GSTR-3B Due Date</th>
                  <th>GSTR-3B Status &amp; ARN</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {FY_MONTHS.map((mObj) => {
                  const r = monthRangeForFy(fyStartYear, mObj.m);
                  const d = dueDatesForPeriod(r.toDate, "MONTHLY");
                  const rec = historyByPeriod[r.periodKey] || {};
                  const r1 = rec.GSTR1;
                  const r3 = rec.GSTR3B;
                  const b1 = STATUS_BADGE[r1?.status || "DRAFT"];
                  const b3 = STATUS_BADGE[r3?.status || "DRAFT"];
                  return (
                    <tr key={r.periodKey}>
                      <td>
                        <strong>{mObj.label} {r.periodKey.slice(0, 4)}</strong>
                        <span style={{ display: "block", fontSize: 11, color: "#64748b" }}>
                          {r.periodKey}
                        </span>
                      </td>
                      <td>{d.gstr1}</td>
                      <td>
                        <span className={`dl-status ${b1.className}`}>
                          <span className="dl-status-dot" />
                          {b1.label}
                        </span>
                        {r1?.arn && (
                          <span style={{ display: "block", fontSize: 11, color: "#475569", marginTop: 3 }}>
                            ARN: {r1.arn}
                          </span>
                        )}
                      </td>
                      <td>{d.gstr3b}</td>
                      <td>
                        <span className={`dl-status ${b3.className}`}>
                          <span className="dl-status-dot" />
                          {b3.label}
                        </span>
                        {r3?.arn && (
                          <span style={{ display: "block", fontSize: 11, color: "#475569", marginTop: 3 }}>
                            ARN: {r3.arn}
                          </span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="form-button form-button-secondary"
                          onClick={() => {
                            setFrequency("MONTHLY");
                            setSelectedMonth(mObj.m);
                            setMainTab("READINESS");
                          }}
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SEND TO CA MODAL */}
      {showCaModal && (
        <div className="gst-ret-modal-backdrop" onClick={() => setShowCaModal(false)}>
          <div className="gst-ret-modal" onClick={(e) => e.stopPropagation()}>
            <div className="gst-ret-modal-head">
              <h3>Send GST Return Pack to CA</h3>
              <button
                type="button"
                style={{ border: 0, background: "transparent", cursor: "pointer" }}
                onClick={() => setShowCaModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form className="gst-ret-form-grid" onSubmit={handleSendToCa}>
              {workspace?.caProfiles?.length > 0 && (
                <div className="gst-ret-field full">
                  <label>Select Saved CA Profile</label>
                  <select
                    onChange={(e) => {
                      const found = workspace.caProfiles.find((c) => c._id === e.target.value);
                      if (found) {
                        setCaForm((p) => ({
                          ...p,
                          caName: found.name || "",
                          caEmail: found.email || "",
                        }));
                      }
                    }}
                    defaultValue=""
                  >
                    <option value="">-- Choose saved CA or type below --</option>
                    {workspace.caProfiles.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name} {c.firmName ? `(${c.firmName})` : ""} — {c.email}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="gst-ret-field">
                <label>CA Name</label>
                <input
                  type="text"
                  placeholder="e.g. CA Rajesh Sharma"
                  value={caForm.caName}
                  onChange={(e) => setCaForm((p) => ({ ...p, caName: e.target.value }))}
                />
              </div>

              <div className="gst-ret-field">
                <label>Return Type</label>
                <select
                  value={caForm.returnType}
                  onChange={(e) => setCaForm((p) => ({ ...p, returnType: e.target.value }))}
                >
                  <option value="GSTR1">GSTR-1 + Working Pack</option>
                  <option value="GSTR3B">GSTR-3B + Working Pack</option>
                </select>
              </div>

              <div className="gst-ret-field full">
                <label>CA Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="ca@firm.com"
                  value={caForm.caEmail}
                  onChange={(e) => setCaForm((p) => ({ ...p, caEmail: e.target.value }))}
                />
              </div>

              <div className="gst-ret-field full">
                <label>Message / Instructions for CA</label>
                <textarea
                  rows={3}
                  placeholder="Attached CA GST Excel & Portal JSON for filing..."
                  value={caForm.note}
                  onChange={(e) => setCaForm((p) => ({ ...p, note: e.target.value }))}
                />
              </div>

              <div className="gst-ret-field full" style={{ display: "flex", flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 11.5, color: "#64748b" }}>
                  Attaches: <strong>CA_GST_Return.xlsx</strong>
                  {g1?.canGeneratePortalJson ? " + GSTR1_Portal.json" : ""}
                </span>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="form-button form-button-secondary"
                    onClick={() => setShowCaModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="so-primary-button"
                    disabled={sendingCa}
                  >
                    <Mail size={14} />
                    {sendingCa ? "Sending..." : "Email CA Now"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
