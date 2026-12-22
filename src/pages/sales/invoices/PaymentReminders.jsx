import { useCallback, useEffect, useState } from "react";
import { Bell, Copy, CreditCard, Mail, MessageSquare, QrCode, RefreshCw, Save } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import toast from "react-hot-toast";
import Button from "../../../components/common/Form/Button";
import StatusField from "../../../components/common/StatusField/StatusField";
import { paymentReminderApi } from "../../../services/modules/enterpriseApi";

const formatInr = (paise) =>
  `₹${(Number(paise || 0) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function PaymentReminders() {
  const [data, setData] = useState({
    config: { upiId: "", upiPayeeName: "", milestones: [3, 7, 15, 30], channels: ["EMAIL", "WHATSAPP"], messageTemplate: "", razorpay: {} },
    bankLedgers: [],
    overdueInvoices: [],
    logs: [],
    summary: {},
  });
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [qrInvoice, setQrInvoice] = useState(null);
  const [showConfig, setShowConfig] = useState(false);

  const [cfgForm, setCfgForm] = useState({
    upiId: "",
    upiPayeeName: "",
    milestonesText: "3, 7, 15, 30",
    channels: ["EMAIL", "WHATSAPP"],
    autoEnabled: false,
    messageTemplate: "",
    razorpayEnabled: false,
    razorpayKeyId: "",
    razorpayKeySecret: "",
    razorpayWebhookSecret: "",
    razorpayLedgerId: "",
    hasRazorpayKeySecret: false,
    hasRazorpayWebhookSecret: false,
  });

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      const res = await paymentReminderApi.dashboard();
      const d = res?.data || {};
      setData(d);
      if (d.config) {
        const rz = d.config.razorpay || {};
        setCfgForm({
          upiId: d.config.upiId || "",
          upiPayeeName: d.config.upiPayeeName || "",
          milestonesText: (d.config.milestones || [3, 7, 15, 30]).join(", "),
          channels: d.config.channels || ["EMAIL", "WHATSAPP"],
          autoEnabled: Boolean(d.config.autoEnabled),
          messageTemplate: d.config.messageTemplate || "",
          razorpayEnabled: Boolean(rz.enabled),
          razorpayKeyId: rz.keyId || "",
          razorpayKeySecret: "",
          razorpayWebhookSecret: "",
          razorpayLedgerId: rz.defaultReceiptLedgerId || "",
          hasRazorpayKeySecret: Boolean(rz.hasKeySecret),
          hasRazorpayWebhookSecret: Boolean(rz.hasWebhookSecret),
        });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load overdue reminders");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    try {
      setBusyKey("cfg");
      const milestones = cfgForm.milestonesText
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      await paymentReminderApi.saveConfig({
        upiId: cfgForm.upiId,
        upiPayeeName: cfgForm.upiPayeeName,
        milestones: milestones.length ? milestones : [3, 7, 15, 30],
        channels: cfgForm.channels,
        autoEnabled: cfgForm.autoEnabled,
        messageTemplate: cfgForm.messageTemplate,
        razorpay: {
          enabled: Boolean(cfgForm.razorpayEnabled),
          keyId: cfgForm.razorpayKeyId,
          defaultReceiptLedgerId: cfgForm.razorpayLedgerId || null,
          ...(cfgForm.razorpayKeySecret ? { keySecret: cfgForm.razorpayKeySecret } : {}),
          ...(cfgForm.razorpayWebhookSecret ? { webhookSecret: cfgForm.razorpayWebhookSecret } : {}),
        },
      });
      toast.success("UPI & reminder settings saved");
      setShowConfig(false);
      await loadDashboard();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save settings");
    } finally {
      setBusyKey("");
    }
  };

  const sendReminder = async (inv, channel) => {
    try {
      setBusyKey(`${inv._id}-${channel}`);
      const res = await paymentReminderApi.sendOne(inv._id, { channel });
      if (res?.data?.success) {
        toast.success(res.data.message);
      } else {
        toast.error(res?.data?.message || "Reminder could not be delivered");
      }
      await loadDashboard();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to send reminder");
    } finally {
      setBusyKey("");
    }
  };

  return (
    <div style={{ padding: 20, maxWidth: 1180, margin: "0 auto" }}>
      <div className="dl-header" style={{ flexWrap: "wrap", alignItems: "center", marginBottom: 16 }}>
        <div className="dl-header-content">
          <h1 style={{ fontSize: 22, display: "flex", alignItems: "center", gap: 8 }}>
            <Bell size={21} /> Overdue Payment Reminders &amp; UPI Pay
          </h1>
          <p>Follow up on overdue invoices via Email &amp; WhatsApp with dynamic UPI QR links.</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button variant="secondary" onClick={() => setShowConfig((v) => !v)}>
            UPI &amp; Reminder Settings
          </Button>
          <Button
            variant="primary"
            icon={RefreshCw}
            loading={busyKey === "runAll"}
            onClick={async () => {
              try {
                setBusyKey("runAll");
                const res = await paymentReminderApi.runOverdue({ forceAll: true });
                toast.success(res?.data?.message || "Overdue reminder run completed");
                await loadDashboard();
              } catch (err) {
                toast.error(err?.response?.data?.message || "Failed to run reminders");
              } finally {
                setBusyKey("");
              }
            }}
          >
            Run Overdue Reminders Now
          </Button>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div className="dl-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Overdue Invoices</div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{data.summary?.overdueCount || 0}</div>
        </div>
        <div className="dl-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Total Overdue Amount</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#dc2626" }}>
            {formatInr(data.summary?.totalOverduePaise)}
          </div>
        </div>
        <div className="dl-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>30+ Days Overdue</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#d97706" }}>
            {data.summary?.over30DaysCount || 0}
          </div>
        </div>
        <div className="dl-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Reminders Sent</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "var(--primary-color, #16a34a)" }}>
            {data.summary?.remindersSentCount || 0}
          </div>
        </div>
      </div>

      {showConfig && (
        <form
          onSubmit={handleSaveConfig}
          className="dl-card"
          style={{ padding: 18, marginBottom: 18, display: "flex", flexDirection: "column", gap: 12 }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
            <div>
              <label className="form-label">Company UPI ID (for Pay QR)</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. mycompany@icici"
                value={cfgForm.upiId}
                onChange={(e) => setCfgForm((p) => ({ ...p, upiId: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">UPI Payee Name</label>
              <input
                type="text"
                className="form-input"
                placeholder="Business Name"
                value={cfgForm.upiPayeeName}
                onChange={(e) => setCfgForm((p) => ({ ...p, upiPayeeName: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">Milestones (days overdue)</label>
              <input
                type="text"
                className="form-input"
                value={cfgForm.milestonesText}
                onChange={(e) => setCfgForm((p) => ({ ...p, milestonesText: e.target.value }))}
              />
            </div>
          </div>
          <div>
            <label className="form-label">Reminder Message Template</label>
            <textarea
              rows={2}
              className="form-input"
              value={cfgForm.messageTemplate}
              onChange={(e) => setCfgForm((p) => ({ ...p, messageTemplate: e.target.value }))}
            />
          </div>

          <div style={{ borderTop: "1px solid var(--border-color, #e2e8f0)", paddingTop: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <strong style={{ fontSize: 13 }}>Razorpay Payment Links &amp; Auto-Reconciliation Webhook (Optional)</strong>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={Boolean(cfgForm.razorpayEnabled)}
                  onChange={(e) => setCfgForm((p) => ({ ...p, razorpayEnabled: e.target.checked }))}
                />
                <span>Enable Razorpay Gateway</span>
              </label>
            </div>
            <p style={{ margin: "0 0 10px", fontSize: 11, color: "var(--text-secondary)" }}>
              Optional — leave off if you only use UPI QR or bank transfer. You can also toggle this in Settings &rarr; Company Settings.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}>
              <div>
                <label className="form-label">Razorpay Key ID</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="rzp_test_... or rzp_live_..."
                  value={cfgForm.razorpayKeyId}
                  disabled={!cfgForm.razorpayEnabled}
                  onChange={(e) => setCfgForm((p) => ({ ...p, razorpayKeyId: e.target.value }))}
                />
              </div>
              <div>
                <label className="form-label">
                  {cfgForm.hasRazorpayKeySecret ? "Key Secret (Saved — leave blank to keep)" : "Razorpay Key Secret"}
                </label>
                <input
                  type="password"
                  className="form-input"
                  placeholder={cfgForm.hasRazorpayKeySecret ? "••••••••••••" : "Enter Key Secret"}
                  value={cfgForm.razorpayKeySecret}
                  disabled={!cfgForm.razorpayEnabled}
                  onChange={(e) => setCfgForm((p) => ({ ...p, razorpayKeySecret: e.target.value }))}
                />
              </div>
              <div>
                <label className="form-label">
                  {cfgForm.hasRazorpayWebhookSecret ? "Webhook Secret (Saved)" : "Razorpay Webhook Secret"}
                </label>
                <input
                  type="password"
                  className="form-input"
                  placeholder={cfgForm.hasRazorpayWebhookSecret ? "••••••••••••" : "From Razorpay Webhooks"}
                  value={cfgForm.razorpayWebhookSecret}
                  disabled={!cfgForm.razorpayEnabled}
                  onChange={(e) => setCfgForm((p) => ({ ...p, razorpayWebhookSecret: e.target.value }))}
                />
              </div>
              <div>
                <label className="form-label">Deposit Bank Ledger</label>
                <select
                  className="form-input"
                  value={cfgForm.razorpayLedgerId}
                  disabled={!cfgForm.razorpayEnabled}
                  onChange={(e) => setCfgForm((p) => ({ ...p, razorpayLedgerId: e.target.value }))}
                >
                  <option value="">Auto-select first active Bank ledger</option>
                  {(data.bankLedgers || []).map((l) => (
                    <option key={l._id} value={l._id}>
                      {l.code} · {l.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p style={{ margin: "6px 0 0", fontSize: 11, color: "var(--text-secondary)" }}>
              Webhook URL for auto-marking invoices paid: <code>https://truebillapi.trustiqtech.com/api/webhooks/razorpay</code>
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Button variant="secondary" onClick={() => setShowConfig(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" icon={Save} loading={busyKey === "cfg"}>
              Save Config
            </Button>
          </div>
        </form>
      )}

      {qrInvoice && (
        <div
          className="dl-card"
          style={{ padding: 18, marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}
        >
          <div>
            <h3 style={{ margin: "0 0 6px" }}>
              UPI Collect QR — {qrInvoice.invoiceNumber} ({qrInvoice.customerName})
            </h3>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
              Amount: <strong>{formatInr(qrInvoice.outstandingAmountPaise)}</strong>
            </p>
            {!qrInvoice.upiLink && (
              <p style={{ margin: "6px 0 0", fontSize: 12, color: "#d97706" }}>
                Add your Company UPI ID in &quot;UPI &amp; Reminder Settings&quot; above to generate scannable UPI QR links.
              </p>
            )}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            {qrInvoice.upiLink && <QRCodeSVG value={qrInvoice.upiLink} size={112} />}
            <Button variant="secondary" size="small" onClick={() => setQrInvoice(null)}>
              Close
            </Button>
          </div>
        </div>
      )}

      <div className="dl-card" style={{ marginBottom: 18 }}>
        {loading ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--text-secondary)" }}>
            Scanning overdue receivables...
          </div>
        ) : data.overdueInvoices?.length === 0 ? (
          <div style={{ padding: 28, textAlign: "center", color: "var(--text-secondary)" }}>
            Great! There are no overdue unpaid sales invoices right now.
          </div>
        ) : (
          <div className="dl-table-wrapper">
            <table className="dl-table">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Customer</th>
                  <th>Due Date</th>
                  <th>Overdue By</th>
                  <th>Outstanding</th>
                  <th>Last Reminder</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.overdueInvoices.map((inv) => (
                  <tr key={inv._id}>
                    <td>
                      <strong>{inv.invoiceNumber}</strong>
                    </td>
                    <td>
                      <div>{inv.customerName}</div>
                      <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                        {[inv.customerPhone, inv.customerEmail].filter(Boolean).join(" · ") || "No contact"}
                      </div>
                    </td>
                    <td>{new Date(inv.dueDate).toLocaleDateString("en-IN")}</td>
                    <td>
                      <strong style={{ color: inv.daysOverdue >= 30 ? "#dc2626" : "#d97706" }}>
                        {inv.daysOverdue} day(s)
                      </strong>
                    </td>
                    <td>
                      <strong>{formatInr(inv.outstandingAmountPaise)}</strong>
                    </td>
                    <td>
                      {inv.lastReminder ? (
                        <div>
                          <StatusField value={inv.lastReminder.status} />
                          <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                            {inv.lastReminder.channel} ·{" "}
                            {new Date(inv.lastReminder.sentAt).toLocaleDateString("en-IN")}
                          </div>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <Button
                          variant="primary"
                          size="small"
                          icon={Mail}
                          loading={busyKey === `${inv._id}-EMAIL`}
                          onClick={() => sendReminder(inv, "EMAIL")}
                        >
                          Email
                        </Button>
                        <Button
                          variant="secondary"
                          size="small"
                          icon={MessageSquare}
                          loading={busyKey === `${inv._id}-WHATSAPP`}
                          onClick={() => sendReminder(inv, "WHATSAPP")}
                        >
                          WhatsApp
                        </Button>
                        <Button
                          variant="secondary"
                          size="small"
                          icon={QrCode}
                          onClick={() => setQrInvoice(inv)}
                        >
                          UPI QR
                        </Button>
                        {inv.paymentLink?.shortUrl ? (
                          <>
                            <Button
                              variant="secondary"
                              size="small"
                              icon={Copy}
                              onClick={() => {
                                navigator.clipboard?.writeText(inv.paymentLink.shortUrl);
                                toast.success("Payment link copied");
                              }}
                            >
                              Copy Link
                            </Button>
                            <Button
                              variant="secondary"
                              size="small"
                              icon={RefreshCw}
                              loading={busyKey === `${inv._id}-sync`}
                              onClick={async () => {
                                try {
                                  setBusyKey(`${inv._id}-sync`);
                                  const res = await paymentReminderApi.syncPaymentLink(inv._id);
                                  toast.success(res?.data?.message || "Payment status checked");
                                  await loadDashboard();
                                } catch (err) {
                                  toast.error(err?.response?.data?.message || "Sync failed");
                                } finally {
                                  setBusyKey("");
                                }
                              }}
                            >
                              Sync Paid
                            </Button>
                          </>
                        ) : data.config?.razorpay?.enabled ? (
                          <Button
                            variant="secondary"
                            size="small"
                            icon={CreditCard}
                            loading={busyKey === `${inv._id}-link`}
                            onClick={async () => {
                              try {
                                setBusyKey(`${inv._id}-link`);
                                const res = await paymentReminderApi.createPaymentLink(inv._id);
                                const url = res?.data?.paymentLink?.shortUrl;
                                if (url) navigator.clipboard?.writeText(url);
                                toast.success("Razorpay link created & copied!");
                                await loadDashboard();
                              } catch (err) {
                                toast.error(err?.response?.data?.message || "Failed to create payment link");
                              } finally {
                                setBusyKey("");
                              }
                            }}
                          >
                            Pay Link
                          </Button>
                        ) : null}
                      </div>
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
