import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cloud,
  Database,
  Download,
  HardDrive,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import toast from "react-hot-toast";
import developerBackupApi from "../../services/modules/developerBackupApi";
import "./DeveloperDbBackup.css";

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

export default function DeveloperDbBackup() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [running, setRunning] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const [config, setConfig] = useState({
    enabled: true,
    scheduleHourIST: 2,
    scheduleMinuteIST: 0,
    retentionDays: 30,
    endpoint: "https://s3.us-east-005.backblazeb2.com",
    region: "us-east-005",
    bucketName: "TrustIQbackup",
    keyPrefix: "mongo-backups/",
    accessKeyId: "",
    secretAccessKey: "",
    hasSecretKey: false,
  });

  const [remoteFiles, setRemoteFiles] = useState([]);
  const [remoteError, setRemoteError] = useState("");
  const [logs, setLogs] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [backupTenantCode, setBackupTenantCode] = useState("");

  const [restoreTarget, setRestoreTarget] = useState(null); // { type: 'b2' | 'file', key?, file? }
  const [restoreTenantCode, setRestoreTenantCode] = useState("");
  const [dropExisting, setDropExisting] = useState(false);
  const fileInputRef = useRef(null);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const res = await developerBackupApi.getDashboard();
      const d = res?.data?.data || {};
      if (d.config) {
        setConfig((prev) => ({
          ...prev,
          ...d.config,
          secretAccessKey: "",
        }));
      }
      setRemoteFiles(Array.isArray(d.remoteFiles) ? d.remoteFiles : []);
      setRemoteError(d.remoteError || "");
      setLogs(Array.isArray(d.logs) ? d.logs : []);
      setTenants(Array.isArray(d.tenants) ? d.tenants : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load DB backup console");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveConfig = async (e) => {
    e?.preventDefault();
    try {
      setSaving(true);
      const res = await developerBackupApi.saveConfig({
        enabled: config.enabled,
        scheduleHourIST: Number(config.scheduleHourIST),
        scheduleMinuteIST: Number(config.scheduleMinuteIST),
        retentionDays: Number(config.retentionDays),
        endpoint: config.endpoint,
        region: config.region,
        bucketName: config.bucketName,
        keyPrefix: config.keyPrefix,
        accessKeyId: config.accessKeyId,
        ...(config.secretAccessKey ? { secretAccessKey: config.secretAccessKey } : {}),
      });
      toast.success(res?.data?.message || "Backup configuration saved");
      await loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save configuration");
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    try {
      setTesting(true);
      const res = await developerBackupApi.testConnection({
        endpoint: config.endpoint,
        region: config.region,
        bucketName: config.bucketName,
        keyPrefix: config.keyPrefix,
        accessKeyId: config.accessKeyId,
        ...(config.secretAccessKey ? { secretAccessKey: config.secretAccessKey } : {}),
      });
      toast.success(res?.data?.message || "Connected to Backblaze B2");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Backblaze B2 connection failed");
    } finally {
      setTesting(false);
    }
  };

  const handleUseEnvKeys = async () => {
    try {
      setSaving(true);
      await developerBackupApi.saveConfig({ clearKeys: true });
      toast.success("Switched to server .env Backblaze B2 keys");
      await loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to switch to .env keys");
    } finally {
      setSaving(false);
    }
  };

  const handleRunBackup = async () => {
    try {
      setRunning(true);
      const scopeLabel = backupTenantCode
        ? `tenant ${backupTenantCode}`
        : "all MongoDB databases";
      const toastId = toast.loading(`Backing up ${scopeLabel} to Backblaze B2...`);
      const res = await developerBackupApi.runBackup(backupTenantCode);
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
      const res = await developerBackupApi.downloadBackup(file.key);
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.fileName || "truebill-backup.ejson.gz";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      toast.success("Backup downloaded", { id: toastId });
    } catch (err) {
      toast.dismiss();
      toast.error(err?.response?.data?.message || "Download failed");
    }
  };

  const handleDelete = async (file) => {
    if (!window.confirm(`Delete ${file.fileName} from Backblaze B2 (${config.bucketName})?`)) {
      return;
    }
    try {
      await developerBackupApi.deleteBackup(file.key);
      toast.success("Backup deleted");
      await loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Delete failed");
    }
  };

  const confirmRestore = async () => {
    if (!restoreTarget) return;
    try {
      setRestoring(true);
      const targetCode = String(restoreTenantCode || "").trim().toUpperCase();
      const toastId = toast.loading(
        targetCode
          ? `Restoring tenant ${targetCode} from backup...`
          : "Restoring MongoDB cluster from backup...",
      );
      if (restoreTarget.type === "b2") {
        const res = await developerBackupApi.restoreFromB2({
          s3Key: restoreTarget.key,
          dropExisting,
          ...(targetCode ? { tenantCode: targetCode } : {}),
        });
        toast.success(res?.data?.message || "Database restored", { id: toastId });
      } else if (restoreTarget.type === "file" && restoreTarget.file) {
        const fd = new FormData();
        fd.append("backup", restoreTarget.file);
        fd.append("dropExisting", String(dropExisting));
        if (targetCode) fd.append("tenantCode", targetCode);
        const res = await developerBackupApi.restoreFromUpload(fd);
        toast.success(res?.data?.message || "Database restored", { id: toastId });
      }
      setRestoreTarget(null);
      setRestoreTenantCode("");
      setDropExisting(false);
      await loadAll();
    } catch (err) {
      toast.dismiss();
      toast.error(err?.response?.data?.message || "Database restore failed");
    } finally {
      setRestoring(false);
    }
  };

  const lastSuccess = logs.find(
    (l) => l.status === "SUCCESS" && ["AUTO_NIGHTLY", "MANUAL"].includes(l.backupType),
  );

  const scheduleHour = Number(config.scheduleHourIST || 0);
  const scheduleMinute = Number(config.scheduleMinuteIST || 0);
  const scheduleText = `${String(scheduleHour % 12 || 12).padStart(2, "0")}:${String(scheduleMinute).padStart(2, "0")} ${scheduleHour >= 12 ? "PM" : "AM"} IST`;

  return (
    <div className="dbb-page">
      <div className="dbb-head">
        <div className="dbb-title-wrap">
          <div className="dbb-title-icon">
            <Database size={22} />
          </div>
          <div>
            <h1>Database Backup & Crash Recovery</h1>
            <p>
              Developer-only Backblaze B2 nightly snapshots & full multi-tenant MongoDB restore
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
                setRestoreTenantCode("");
                setRestoreTarget({ type: "file", file, name: file.name });
              }
            }}
          />

          <select
            value={backupTenantCode}
            onChange={(e) => setBackupTenantCode(e.target.value)}
            disabled={running || restoring}
            style={{
              padding: "8px 10px",
              borderRadius: 9,
              border: "1px solid var(--border-color, #cbd5e1)",
              background: "var(--card-bg, #ffffff)",
              color: "var(--text-primary, #0f172a)",
              fontSize: 13,
            }}
            title="Select Full Cluster or a Single Tenant to back up"
          >
            <option value="">All Databases (Full Cluster)</option>
            {tenants.map((t) => (
              <option key={t._id} value={t.clientCode}>
                {t.clientCode} — {t.businessName}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="dbb-btn dbb-btn-primary"
            onClick={handleRunBackup}
            disabled={running || restoring}
          >
            <Cloud size={15} />
            {running
              ? "Backing Up..."
              : backupTenantCode
                ? `Backup ${backupTenantCode}`
                : "Backup All to B2"}
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="dbb-stats">
        <div className="dbb-stat-card">
          <div className="dbb-stat-label">
            <Clock size={14} /> Last Successful Backup
          </div>
          <div className="dbb-stat-val">
            {lastSuccess ? formatIst(lastSuccess.completedAt || lastSuccess.createdAt) : "None yet"}
          </div>
          <div className="dbb-stat-sub">
            {lastSuccess ? `${lastSuccess.backupType} · ${formatBytes(lastSuccess.sizeBytes)}` : "Run Backup Now to initialize"}
          </div>
        </div>

        <div className="dbb-stat-card">
          <div className="dbb-stat-label">
            <ShieldCheck size={14} /> Nightly Schedule
          </div>
          <div className="dbb-stat-val">{config.enabled ? scheduleText : "Paused"}</div>
          <div className="dbb-stat-sub">
            Retention: keep {config.retentionDays} days in {config.bucketName}
          </div>
        </div>

        <div className="dbb-stat-card">
          <div className="dbb-stat-label">
            <HardDrive size={14} /> Cluster Databases
          </div>
          <div className="dbb-stat-val">
            {lastSuccess ? `${lastSuccess.databasesCount} DBs` : "Main + Tenants"}
          </div>
          <div className="dbb-stat-sub">
            {lastSuccess
              ? `${lastSuccess.collectionsCount} collections · ${lastSuccess.documentsCount} docs`
              : "Includes truebill + all tenant DBs"}
          </div>
        </div>

        <div className="dbb-stat-card">
          <div className="dbb-stat-label">
            <Cloud size={14} /> Backups in Backblaze B2
          </div>
          <div className="dbb-stat-val">{remoteFiles.length} snapshots</div>
          <div className="dbb-stat-sub">Bucket: {config.bucketName}</div>
        </div>
      </div>

      {/* Backblaze B2 Configuration */}
      <form className="dbb-card" onSubmit={handleSaveConfig}>
        <div className="dbb-card-head">
          <h2>
            <Cloud size={17} /> Backblaze B2 & Nightly Auto-Backup Settings
          </h2>
          <span className={`dbb-pill ${config.hasSecretKey ? "dbb-pill-ok" : "dbb-pill-err"}`}>
            {config.hasSecretKey ? "Key Saved" : "Key Missing"}
          </span>
        </div>

        <div className="dbb-form-grid">
          <label className="dbb-field">
            <span>S3 Endpoint</span>
            <input
              value={config.endpoint}
              onChange={(e) => setConfig((c) => ({ ...c, endpoint: e.target.value }))}
              placeholder="https://s3.us-east-005.backblazeb2.com"
            />
          </label>

          <label className="dbb-field">
            <span>Region</span>
            <input
              value={config.region}
              onChange={(e) => setConfig((c) => ({ ...c, region: e.target.value }))}
              placeholder="us-east-005"
            />
          </label>

          <label className="dbb-field">
            <span>Bucket Name</span>
            <input
              value={config.bucketName}
              onChange={(e) => setConfig((c) => ({ ...c, bucketName: e.target.value }))}
              placeholder="TrustIQbackup"
            />
          </label>

          <label className="dbb-field">
            <span>Backblaze keyID (Access Key ID)</span>
            <input
              value={config.accessKeyId}
              onChange={(e) => setConfig((c) => ({ ...c, accessKeyId: e.target.value }))}
              placeholder="e.g. 005c23331064a7f3000000001"
            />
            <small style={{ fontSize: 11, color: "var(--text-secondary, #64748b)" }}>
              From Backblaze → Application Keys: use the 25-char <strong>keyID</strong> (starts with <code>005...</code>), NOT Bucket ID or Key Name.
            </small>
          </label>

          <label className="dbb-field">
            <span>Application Key {config.hasSecretKey ? "(Saved — enter to replace)" : ""}</span>
            <input
              type="password"
              value={config.secretAccessKey}
              onChange={(e) => setConfig((c) => ({ ...c, secretAccessKey: e.target.value }))}
              placeholder={config.hasSecretKey ? "••••••••••••••••••••" : "Enter Backblaze applicationKey"}
            />
          </label>

          <label className="dbb-field">
            <span>Folder Prefix</span>
            <input
              value={config.keyPrefix}
              onChange={(e) => setConfig((c) => ({ ...c, keyPrefix: e.target.value }))}
              placeholder="mongo-backups/"
            />
          </label>

          <label className="dbb-field">
            <span>Nightly Hour (IST 0–23)</span>
            <input
              type="number"
              min="0"
              max="23"
              value={config.scheduleHourIST}
              onChange={(e) => setConfig((c) => ({ ...c, scheduleHourIST: e.target.value }))}
            />
          </label>

          <label className="dbb-field">
            <span>Nightly Minute (IST 0–59)</span>
            <input
              type="number"
              min="0"
              max="59"
              value={config.scheduleMinuteIST}
              onChange={(e) => setConfig((c) => ({ ...c, scheduleMinuteIST: e.target.value }))}
            />
          </label>

          <label className="dbb-field">
            <span>Retention Days</span>
            <input
              type="number"
              min="1"
              max="3650"
              value={config.retentionDays}
              onChange={(e) => setConfig((c) => ({ ...c, retentionDays: e.target.value }))}
            />
          </label>
        </div>

        <label className="dbb-toggle-row">
          <input
            type="checkbox"
            checked={Boolean(config.enabled)}
            onChange={(e) => setConfig((c) => ({ ...c, enabled: e.target.checked }))}
          />
          <span>Enable automatic nightly full-DB backup to Backblaze B2 (runs in Dokploy backend without VPS cron)</span>
        </label>

        <div className="dbb-form-foot">
          <button type="submit" className="dbb-btn dbb-btn-primary" disabled={saving}>
            <Save size={15} />
            {saving ? "Saving..." : "Save Configuration"}
          </button>
          <button
            type="button"
            className="dbb-btn"
            onClick={handleTestConnection}
            disabled={testing}
          >
            <CheckCircle2 size={15} />
            {testing ? "Testing..." : "Test B2 Connection"}
          </button>
          <button
            type="button"
            className="dbb-btn"
            onClick={handleUseEnvKeys}
            disabled={saving || testing}
            title="Clear saved UI credentials and use B2_KEY_ID / B2_APP_KEY from backend .env"
          >
            <RefreshCw size={15} />
            Use Server .env Keys
          </button>
        </div>
      </form>

      {/* Remote Backups in Backblaze B2 */}
      <div className="dbb-card">
        <div className="dbb-card-head">
          <h2>
            <HardDrive size={17} /> Backblaze B2 Snapshots ({config.bucketName})
          </h2>
        </div>

        {remoteError && <div className="dbb-alert">{remoteError}</div>}

        <div className="dbb-table-wrap">
          <table className="dbb-table">
            <thead>
              <tr>
                <th>Backup File</th>
                <th>Created (IST)</th>
                <th>Size</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {remoteFiles.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ color: "var(--text-secondary)" }}>
                    No backups found in Backblaze B2 yet. Save your B2 keys and click &ldquo;Backup Now to B2&rdquo;.
                  </td>
                </tr>
              ) : (
                remoteFiles.map((file) => (
                  <tr key={file.key}>
                    <td>
                      <strong>{file.fileName}</strong>
                    </td>
                    <td>{formatIst(file.lastModified)}</td>
                    <td>{formatBytes(file.sizeBytes)}</td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          className="dbb-btn dbb-btn-sm"
                          onClick={() => handleDownload(file)}
                        >
                          <Download size={13} /> Download
                        </button>
                        <button
                          type="button"
                          className="dbb-btn dbb-btn-sm dbb-btn-primary"
                          onClick={() => {
                            setDropExisting(false);
                            setRestoreTenantCode("");
                            setRestoreTarget({ type: "b2", key: file.key, name: file.fileName });
                          }}
                        >
                          <RotateCcw size={13} /> Restore DB
                        </button>
                        <button
                          type="button"
                          className="dbb-btn dbb-btn-sm"
                          onClick={() => handleDelete(file)}
                        >
                          <Trash2 size={13} /> Delete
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

      {/* Backup & Restore Activity Logs */}
      <div className="dbb-card">
        <div className="dbb-card-head">
          <h2>
            <Clock size={17} /> Backup & Restore Logs
          </h2>
        </div>

        <div className="dbb-table-wrap">
          <table className="dbb-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Status</th>
                <th>File</th>
                <th>Databases / Docs</th>
                <th>Size</th>
                <th>Duration</th>
                <th>Time (IST)</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ color: "var(--text-secondary)" }}>
                    No backup activity recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log._id}>
                    <td>{log.backupType}</td>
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
                    <td>
                      {log.databasesCount || 0} DBs · {log.documentsCount || 0} docs
                    </td>
                    <td>{formatBytes(log.sizeBytes)}</td>
                    <td>{log.durationMs ? `${(log.durationMs / 1000).toFixed(1)}s` : "—"}</td>
                    <td>
                      {formatIst(log.completedAt || log.startedAt)}
                      {log.error ? (
                        <div style={{ color: "#b91c1c", fontSize: 11 }}>{log.error}</div>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Restore Confirmation Modal */}
      {restoreTarget && (
        <div className="dbb-modal-backdrop" onClick={() => !restoring && setRestoreTarget(null)}>
          <div className="dbb-modal" onClick={(e) => e.stopPropagation()}>
            <h3>
              <AlertTriangle size={18} color="#dc2626" /> Confirm Database Restore
            </h3>
            <p>
              You are about to restore MongoDB data from{" "}
              <strong>{restoreTarget.name}</strong>.
            </p>

            <label className="dbb-field" style={{ marginBottom: 12 }}>
              <span>Restore Scope (Full Cluster or Single Tenant e.g. TRD001)</span>
              <select
                value={restoreTenantCode}
                onChange={(e) => setRestoreTenantCode(e.target.value)}
                disabled={restoring}
              >
                <option value="">Entire Cluster (Main DB + All Tenants)</option>
                {tenants.map((t) => (
                  <option key={t._id} value={t.clientCode}>
                    {t.clientCode} Only — {t.businessName}
                  </option>
                ))}
              </select>
              <input
                style={{ marginTop: 6 }}
                value={restoreTenantCode}
                onChange={(e) => setRestoreTenantCode(e.target.value.toUpperCase())}
                placeholder="Or type Tenant Code manually (e.g. TRD001)"
                disabled={restoring}
              />
            </label>

            <label className="dbb-toggle-row" style={{ marginBottom: 14 }}>
              <input
                type="checkbox"
                checked={dropExisting}
                onChange={(e) => setDropExisting(e.target.checked)}
                disabled={restoring}
              />
              <span>
                Replace existing documents (clear collections before restoring — use this for full crash recovery)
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
                {restoring ? "Restoring..." : "Start Restore"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
