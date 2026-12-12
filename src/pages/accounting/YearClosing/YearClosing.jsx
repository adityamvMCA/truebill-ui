import { useCallback, useEffect, useState } from "react";
import { Download, FileCode2, Lock } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../../../components/common/Form/Button";
import StatusField from "../../../components/common/StatusField/StatusField";
import { yearClosingApi } from "../../../services/modules/enterpriseApi";

const formatInr = (paise) =>
  `₹${(Number(paise || 0) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function YearClosing() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [fiscalYear, setFiscalYear] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [equityLedgerId, setEquityLedgerId] = useState("");

  const loadPreview = useCallback(async (customStart, customEnd) => {
    try {
      setLoading(true);
      const res = await yearClosingApi.preview(
        customStart && customEnd ? { startDate: customStart, endDate: customEnd } : {},
      );
      const d = res?.data || {};
      setData(d);
      setFiscalYear((prev) => prev || d.fiscalYear || "");
      setStartDate((prev) => prev || d.startDate || "");
      setEndDate((prev) => prev || d.endDate || "");
      if (d.equityLedgers?.length && !equityLedgerId) {
        setEquityLedgerId(d.equityLedgers[0]._id);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load year-closing preview");
    } finally {
      setLoading(false);
    }
  }, [equityLedgerId]);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  const downloadTally = async () => {
    try {
      setBusyKey("tally");
      const res = await yearClosingApi.downloadTallyXml({ fromDate: startDate, toDate: endDate });
      const blob = new Blob([res.data], { type: "application/xml" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `TrueBill-Tally-${fiscalYear || "Export"}.xml`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Tally XML downloaded");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to export Tally XML");
    } finally {
      setBusyKey("");
    }
  };

  const downloadCaJson = async () => {
    try {
      setBusyKey("ca");
      const res = await yearClosingApi.caPack({ fromDate: startDate, toDate: endDate });
      const blob = new Blob([JSON.stringify(res.data?.data || {}, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `TrueBill-CA-Audit-Pack-${fiscalYear || "FY"}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("CA Audit Pack downloaded");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to download CA Pack");
    } finally {
      setBusyKey("");
    }
  };

  const handleCloseYear = async () => {
    if (!fiscalYear || !startDate || !endDate) {
      toast.error("Specify fiscal year and period dates");
      return;
    }
    try {
      setBusyKey("close");
      const res = await yearClosingApi.close({
        fiscalYear,
        startDate,
        endDate,
        retainedEarningsLedgerId: equityLedgerId || undefined,
      });
      toast.success(res?.data?.message || "Financial year closed");
      await loadPreview(startDate, endDate);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to close financial year");
    } finally {
      setBusyKey("");
    }
  };

  const preview = data?.preview || {};

  return (
    <div style={{ padding: 20, maxWidth: 1180, margin: "0 auto" }}>
      <div className="dl-header" style={{ flexWrap: "wrap", alignItems: "center", marginBottom: 16 }}>
        <div className="dl-header-content">
          <h1 style={{ fontSize: 22, display: "flex", alignItems: "center", gap: 8 }}>
            <Lock size={21} /> Financial Year Closing &amp; CA / Tally Export
          </h1>
          <p>
            Transfer Net Profit/Loss to Capital/Retained Earnings, lock closed fiscal years, and export Tally XML or CA Audit Packs.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button variant="secondary" icon={FileCode2} loading={busyKey === "tally"} onClick={downloadTally}>
            Export Tally XML
          </Button>
          <Button variant="secondary" icon={Download} loading={busyKey === "ca"} onClick={downloadCaJson}>
            Download CA Pack
          </Button>
        </div>
      </div>

      <div className="dl-card" style={{ padding: 18, marginBottom: 16 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12, alignItems: "end" }}>
          <div>
            <label className="form-label">Fiscal Year Label</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. 2025-26"
              value={fiscalYear}
              onChange={(e) => setFiscalYear(e.target.value)}
            />
          </div>
          <div>
            <label className="form-label">Start Date</label>
            <input
              type="date"
              className="form-input"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div>
            <label className="form-label">End Date</label>
            <input
              type="date"
              className="form-input"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <div>
            <label className="form-label">Retained Earnings / Capital Ledger</label>
            <select
              className="form-input"
              value={equityLedgerId}
              onChange={(e) => setEquityLedgerId(e.target.value)}
            >
              <option value="">Auto-resolve / Create Retained Earnings</option>
              {(data?.equityLedgers || []).map((l) => (
                <option key={l._id} value={l._id}>
                  {l.name} ({l.code})
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <Button variant="secondary" onClick={() => loadPreview(startDate, endDate)}>
              Refresh Preview
            </Button>
            <Button variant="primary" icon={Lock} loading={busyKey === "close"} onClick={handleCloseYear}>
              Close Year &amp; Post JV
            </Button>
          </div>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div className="dl-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Total Income ({fiscalYear})</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#15803d" }}>
            {formatInr(preview.totalIncomePaise)}
          </div>
        </div>
        <div className="dl-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Total Expenses ({fiscalYear})</div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{formatInr(preview.totalExpensePaise)}</div>
        </div>
        <div className="dl-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Net Profit / (Loss)</div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 700,
              color: Number(preview.netProfitOrLossPaise || 0) >= 0 ? "var(--primary-color, #16a34a)" : "#dc2626",
            }}
          >
            {formatInr(preview.netProfitOrLossPaise)}
          </div>
        </div>
      </div>

      <div className="dl-card">
        <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--border-color, #e5e7eb)", fontWeight: 600 }}>
          Closed Financial Years
        </div>
        {loading ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--text-secondary)" }}>Loading...</div>
        ) : !data?.locks?.length ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--text-secondary)" }}>
            No financial years closed yet.
          </div>
        ) : (
          <div className="dl-table-wrapper">
            <table className="dl-table">
              <thead>
                <tr>
                  <th>Fiscal Year</th>
                  <th>Period</th>
                  <th>Net Profit / Loss</th>
                  <th>Closing JV</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.locks.map((lk) => (
                  <tr key={lk._id}>
                    <td>
                      <strong>{lk.fiscalYear}</strong>
                    </td>
                    <td>
                      {new Date(lk.startDate).toLocaleDateString("en-IN")} –{" "}
                      {new Date(lk.endDate).toLocaleDateString("en-IN")}
                    </td>
                    <td>{formatInr(lk.netProfitOrLossPaise)}</td>
                    <td>{lk.closingJournalNumber || "—"}</td>
                    <td>
                      <StatusField value={lk.isClosed ? "CLOSED" : "OPEN"} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
