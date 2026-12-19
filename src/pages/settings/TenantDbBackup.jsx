import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Clock,
  Cloud,
  Database,
  Download,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import toast from "react-hot-toast";
import developerBackupApi from "../../services/modules/developerBackupApi";
import "../developer/DeveloperDbBackup.css";

const formatBytes = (bytes) => {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

const formatIst = (value) => {
  if (!value) return "Never";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Never";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
};

export default function TenantDbBackup() {
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const [tenantInfo, setTenantInfo] = useState({
    clientCode: "",
    businessName: "",
  });
  const [scheduleTimeIST, setScheduleTimeIST] = useState("02:00 AM IST");
  const [configured, setConfigured] = useState(false);
  const [snapshots, setSnapshots] = useState([]);
  const [remoteError, setRemoteError] = useState("");
  const [logs, setLogs] = useState([]);

  const [restoreTarget, setRestoreTarget] = useState(null);
  const [dropExisting, setDropExisting] = useState(false);
  const fileInputRef = useRef(null);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const res = await developerBackupApi.getTenantDashboard();
      const d = res?.data?.data || {};
      if (d.tenant) setTenantInfo(d.tenant);
      if (d.scheduleTimeIST) setScheduleTimeIST(d.scheduleTimeIST);
      setConfigured(Boolean(d.configured));
      setSnapshots(Array.isArray(d.snapshots) ? d.snapshots : []);
      setRemoteError(d.remoteError || "");
      setLogs(Array.isArray(d.logs) ? d.logs : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load company backup info");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRunBackup = async () => {
    try {
      setRunning(true);
      const toastId = toast.loading(`Backing up ${tenantInfo.clientCode || "company"} data...`);
      const res = await developerBackupApi.runTenantBackup();
      toast.success(res?.data?.message || "Backup completed", { id: toastId });
      await loadAll();
      window.dispatchEvent(new Event("truebill:backup-updated"));
    } catch (err) {
      toast.dismiss();
      toast.error(err?.response?.data?.message || "Backup failed");
    } finally {
      setRunning(false);
    }
  };

  const handleDownload = async (file) => {
    try {
      const toastId = toast.loading(`Downloading ${file.fileName}...`);
      const res = await developerBackupApi.downloadTenantBackup(file.key);
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.fileName || "company-backup.ejson.gz";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      toast.success("Downloaded", { id: toastId });
    } catch (err) {
      toast.dismiss();
      toast.error(err?.response?.data?.message || "Download failed");
    }
  };

  const confirmRestore = async () => {
    if (!restoreTarget) return;
    try {
      setRestoring(true);
      const toastId = toast.loading(`Restoring ${tenantInfo.clientCode} database...`);
      if (restoreTarget.type === "b2") {
        const res = await developerBackupApi.restoreTenantFromB2({
          s3Key: restoreTarget.key,
          dropExisting,
        });
        toast.success(res?.data?.message || "Company database restored", { id: toastId });
      } else if (restoreTarget.type === "file" && restoreTarget.file) {
        const fd = new FormData();
        fd.append("backup", restoreTarget.file);
        fd.append("dropExisting", String(dropExisting));
        const res = await developerBackupApi.restoreTenantFromUpload(fd);
        toast.success(res?.data?.message || "Company database restored", { id: toastId });
      }
      setRestoreTarget(null);
      setDropExisting(false);
      await loadAll();
    } catch (err) {
      toast.dismiss();
      toast.error(err?.response?.data?.message || "Restore failed");
    } finally {
      setRestoring(false);
    }
  };

  const lastSuccess = logs.find(
    (l) => l.status === "SUCCESS" && ["AUTO_NIGHTLY", "MANUAL"].includes(l.backupType),
  );

  return (
    <div className="dbb-page">
      <div className="dbb-head">
        <div className="dbb-title-wrap">
          <div className="dbb-title-icon">
            <Database size={22} />
          </div>
          <div>
            <h1>
              Company Backup & Restore{" "}
              {tenantInfo.clientCode ? `(${tenantInfo.clientCode})` : ""}
            </h1>
            <p>
              Backup or restore only {tenantInfo.businessName || tenantInfo.clientCode || "your company"} data without affecting any other tenant
            </p>
          </div>
        </div>

        <div className="dbb-actions">
          <button
            type="button"
            className="dbb-btn"
            onClick={loadAll}
            disabled={loading || running || restoring}
          >
            <RefreshCw size={15} />
            Refresh
          </button>

          <button
            type="button"
            className="dbb-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={running || restoring}
          >
            <Upload size={15} />
            Restore from File
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".gz,.json,.ejson"
            style={{ display: "none" }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) {
                setDropExisting(false);
                setRestoreTarget({ type: "file", file, name: file.name });
              }
            }}
          />

          <button
            type="button"
            className="dbb-btn dbb-btn-primary"
            onClick={handleRunBackup}
            disabled={running || restoring || !configured}
          >
            <Cloud size={15} />
            {running ? "Backing Up..." : `Backup ${tenantInfo.clientCode || "Company"} Now`}
          </button>
        </div>
      </div>

      <div className="dbb-stats">
        <div className="dbb-stat-card">
          <div className="dbb-stat-label">
            <Clock size={14} /> Last Available Backup
          </div>
          <div className="dbb-stat-val">
            {lastSuccess ? formatIst(lastSuccess.completedAt || lastSuccess.createdAt) : "None yet"}
          </div>
          <div className="dbb-stat-sub">
            {lastSuccess ? `${lastSuccess.scope || "FULL"} · ${formatBytes(lastSuccess.sizeBytes)}` : "Waiting for first backup"}
          </div>
        </div>

        <div className="dbb-stat-card">
          <div className="dbb-stat-label">
            <ShieldCheck size={14} /> Nightly Auto-Backup
          </div>
          <div className="dbb-stat-val">{scheduleTimeIST}</div>
          <div className="dbb-stat-sub">Managed automatically in cloud</div>
        </div>

        <div className="dbb-stat-card">
          <div className="dbb-stat-label">
            <Cloud size={14} /> Available Snapshots
          </div>
          <div className="dbb-stat-val">{snapshots.length} backups</div>
          <div className="dbb-stat-sub">Scoped to {tenantInfo.clientCode || "this company"}</div>
        </div>

        <div className="dbb-stat-card">
          <div className="dbb-stat-label">
            <Database size={14} /> Backup Storage
          </div>
          <div className="dbb-stat-val">{configured ? "Connected" : "Not Configured"}</div>
          <div className="dbb-stat-sub">Backblaze B2 Cloud Vault</div>
        </div>
      </div>

      <div className="dbb-card">
        <div className="dbb-card-head">
          <h2>
            <Cloud size={17} /> Restore Points for {tenantInfo.clientCode || "Company"}
          </h2>
        </div>

        {remoteError && <div className="dbb-alert">{remoteError}</div>}

        <div className="dbb-table-wrap">
          <table className="dbb-table">
            <thead>
              <tr>
                <th>Backup File</th>
                <th>Scope</th>
                <th>Created (IST)</th>
                <th>Size</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {snapshots.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ color: "var(--text-secondary)" }}>
                    No snapshots available yet.
                  </td>
                </tr>
              ) : (
                snapshots.map((file) => (
                  <tr key={file.key}>
                    <td>
                      <strong>{file.fileName}</strong>
                    </td>
                    <td>{file.scope === "TENANT" ? `${tenantInfo.clientCode} Only` : "Nightly Full (Restores Only Your Company)"}</td>
                    <td>{formatIst(file.lastModified)}</td>
                    <td>{formatBytes(file.sizeBytes)}</td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        {file.canDownload && (
                          <button
                            type="button"
                            className="dbb-btn dbb-btn-sm"
                            onClick={() => handleDownload(file)}
                          >
                            <Download size={13} /> Download
                          </button>
                        )}
                        <button
                          type="button"
                          className="dbb-btn dbb-btn-sm dbb-btn-primary"
                          onClick={() => {
                            setDropExisting(false);
                            setRestoreTarget({ type: "b2", key: file.key, name: file.fileName });
                          }}
                        >
                          <RotateCcw size={13} /> Restore {tenantInfo.clientCode}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="dbb-card">
        <div className="dbb-card-head">
          <h2>
            <Clock size={17} /> Company Backup & Restore Logs
          </h2>
        </div>

        <div className="dbb-table-wrap">
          <table className="dbb-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Scope</th>
                <th>Status</th>
                <th>File</th>
                <th>Size</th>
                <th>Time (IST)</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ color: "var(--text-secondary)" }}>
                    No backup logs yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log._id}>
                    <td>{log.backupType}</td>
                    <td>{log.scope === "TENANT" ? log.tenantCode : "FULL"}</td>
                    <td>
                      <span
                        className={`dbb-pill ${
                          log.status === "SUCCESS"
                            ? "dbb-pill-ok"
                            : log.status === "RUNNING"
                              ? "dbb-pill-run"
                              : "dbb-pill-err"
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td>{log.fileName || "—"}</td>
                    <td>{formatBytes(log.sizeBytes)}</td>
                    <td>{formatIst(log.completedAt || log.startedAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {restoreTarget && (
        <div className="dbb-modal-backdrop" onClick={() => !restoring && setRestoreTarget(null)}>
          <div className="dbb-modal" onClick={(e) => e.stopPropagation()}>
            <h3>
              <AlertTriangle size={18} color="#dc2626" /> Confirm Restore ({tenantInfo.clientCode})
            </h3>
            <p>
              This will restore <strong>only {tenantInfo.businessName || tenantInfo.clientCode}</strong> data from{" "}
              <strong>{restoreTarget.name}</strong>. Other companies are not affected.
            </p>

            <label className="dbb-toggle-row" style={{ marginBottom: 14 }}>
              <input
                type="checkbox"
                checked={dropExisting}
                onChange={(e) => setDropExisting(e.target.checked)}
                disabled={restoring}
              />
              <span>
                Replace existing documents (clear {tenantInfo.clientCode} data before restoring)
              </span>
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                type="button"
                className="dbb-btn"
                onClick={() => setRestoreTarget(null)}
                disabled={restoring}
              >
                Cancel
              </button>
              <button
                type="button"
                className="dbb-btn dbb-btn-danger"
                onClick={confirmRestore}
                disabled={restoring}
              >
                <RotateCcw size={14} />
                {restoring ? "Restoring..." : `Restore ${tenantInfo.clientCode}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
