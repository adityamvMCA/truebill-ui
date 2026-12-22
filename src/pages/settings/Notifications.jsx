import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Bell, CheckCircle2, RotateCcw, Save, Send, Smartphone } from "lucide-react";
import { Capacitor } from "@capacitor/core";

import Select from "../../components/common/Form/Select";
import Button from "../../components/common/Form/Button";

import notificationApi from "../../services/modules/notificationApi";
import { registerFcmToken } from "../../services/fcmService";

const DEFAULT_PREFERENCES = {
  pushEnabled: true,
  soundEnabled: true,
  vibrationEnabled: true,
  dailyStats: true,
  salesInvoice: true,
  salesOrder: true,
  purchaseOrder: true,
  purchaseBill: true,
  lowStock: true,
  paymentReceived: true,
  customerReceipt: true,
  paymentOverdue: true,
  approvalRequired: true,
  newCustomer: true,
  appUpdate: true,
  system: true,
};

const DELIVERY_FIELDS = [
  { name: "pushEnabled", label: "Mobile Push Notifications", description: "Receive alerts on Android mobile even when closed" },
  { name: "soundEnabled", label: "Notification Sound", description: "Play alert sound for incoming notifications" },
  { name: "vibrationEnabled", label: "Vibration", description: "Vibrate mobile device on new notification" },
];

const ALERT_FIELDS = [
  { name: "dailyStats", label: "Daily Greetings & Sales Summary (12 AM & 6 PM)", description: "12:00 AM morning sales comparison greeting & 6:00 PM daily total" },
  { name: "salesInvoice", label: "Sales Invoices", description: "Alerts when sales invoices are posted" },
  { name: "salesOrder", label: "Sales Orders", description: "Alerts on new or updated sales orders" },
  { name: "purchaseOrder", label: "Purchase Orders", description: "Purchase order notifications" },
  { name: "purchaseBill", label: "Purchase Bills", description: "Purchase bill notifications" },
  { name: "lowStock", label: "Low Stock Alerts", description: "Inventory falling below reorder level" },
  { name: "paymentReceived", label: "Payment Received & Receipts", description: "Customer receipts and Razorpay webhook payments" },
  { name: "paymentOverdue", label: "Payment Overdue Notices", description: "Overdue invoice alerts" },
  { name: "approvalRequired", label: "Approvals & Reviews", description: "Documents awaiting approval" },
  { name: "newCustomer", label: "New Customers", description: "Alerts when new customers are added" },
  { name: "appUpdate", label: "App Updates", description: "Android APK & version release alerts" },
  { name: "system", label: "System Notices", description: "Important system notifications" },
];

const ENABLED_OPTIONS = [
  { value: "enabled", label: "Enabled" },
  { value: "disabled", label: "Disabled" },
];

const pickPrefs = (src = {}) =>
  Object.fromEntries(
    Object.entries(DEFAULT_PREFERENCES).map(([k, def]) => [
      k,
      typeof src[k] === "boolean" ? src[k] : def,
    ]),
  );

function Notifications() {
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [savedPreferences, setSavedPreferences] = useState(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingPush, setTestingPush] = useState(false);
  const [deviceTokens, setDeviceTokens] = useState([]);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [prefRes, tokenRes] = await Promise.allSettled([
        notificationApi.getPreferences(),
        notificationApi.getDeviceTokens(),
      ]);
      if (prefRes.status === "fulfilled" && prefRes.value?.data?.data) {
        const next = pickPrefs(prefRes.value.data.data);
        setPreferences(next);
        setSavedPreferences(next);
      }
      if (tokenRes.status === "fulfilled" && tokenRes.value?.data?.data?.tokens) {
        setDeviceTokens(tokenRes.value.data.data.tokens.filter((t) => t.isActive !== false));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const hasChanges = Object.keys(DEFAULT_PREFERENCES).some(
    (name) => preferences[name] !== savedPreferences[name],
  );

  const handleChange = (event) => {
    const { name, value } = event.target;
    setPreferences((previous) => ({
      ...previous,
      [name]: value === "enabled",
    }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      const res = await notificationApi.updatePreferences(preferences);
      const next = pickPrefs(res?.data?.data || preferences);
      setPreferences(next);
      setSavedPreferences(next);
      toast.success("Notification preferences saved");
    } catch (error) {
      toast.error(error?.response?.data?.message || "Unable to save preferences");
    } finally {
      setSaving(false);
    }
  };

  const restoreDefaults = async () => {
    try {
      setSaving(true);
      const res = await notificationApi.resetPreferences();
      const next = pickPrefs(res?.data?.data || DEFAULT_PREFERENCES);
      setPreferences(next);
      setSavedPreferences(next);
      toast.success("Default notification preferences restored");
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to reset preferences");
    } finally {
      setSaving(false);
    }
  };

  const handleTestMobilePush = async () => {
    try {
      setTestingPush(true);
      if (Capacitor.getPlatform() === "android") {
        await registerFcmToken({ force: true });
      }
      const res = await notificationApi.testFcmPush();
      const data = res?.data?.data || {};
      if (data.successCount > 0) {
        toast.success(`Test push sent to ${data.successCount} Android device(s)!`);
      } else {
        toast.error(data.failures?.[0]?.errorMessage || "Push sent with 0 deliveries");
      }
      await loadAll();
    } catch (error) {
      toast.error(error?.response?.data?.message || "No registered Android device found yet. Open the mobile app and sign in once.");
    } finally {
      setTestingPush(false);
    }
  };

  return (
    <div className="company-settings-page">
      <div className="company-settings-header">
        <div className="page-title-row">
          <div className="page-title-icon">
            <Bell size={22} />
          </div>

          <div>
            <h1>Notifications</h1>
            <p>Manage mobile push notifications, daily 12 AM / 6 PM summaries, and alert categories</p>
          </div>
        </div>

        <div className="company-settings-header-actions" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button type="button" variant="secondary" onClick={handleTestMobilePush} disabled={testingPush}>
            <Send size={16} />
            {testingPush ? "Testing Push..." : "Test Mobile Push"}
          </Button>
          <Button type="button" variant="secondary" onClick={restoreDefaults} disabled={saving}>
            <RotateCcw size={16} />
            Restore Defaults
          </Button>
        </div>
      </div>

      <div className="company-settings-content">
        <form onSubmit={handleSave}>
          <div className="settings-card" style={{ marginBottom: 16 }}>
            <div className="settings-card-header">
              <div className="settings-card-icon">
                <Smartphone size={18} />
              </div>
              <div>
                <h2>Mobile Push Delivery ({deviceTokens.length} active device{deviceTokens.length === 1 ? "" : "s"})</h2>
                <p>Server-synced settings for Android FCM push notifications</p>
              </div>
            </div>

            <div className="settings-form-grid">
              {DELIVERY_FIELDS.map((field) => (
                <div key={field.name}>
                  <Select
                    label={field.label}
                    name={field.name}
                    value={preferences[field.name] ? "enabled" : "disabled"}
                    onChange={handleChange}
                    options={ENABLED_OPTIONS}
                    disabled={loading}
                  />
                  <p>{field.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="settings-card">
            <div className="settings-card-header">
              <div className="settings-card-icon">
                <Bell size={18} />
              </div>

              <div>
                <h2>Alert Categories</h2>
                <p>Choose which business alerts trigger in-app &amp; mobile notifications</p>
              </div>
            </div>

            <div className="settings-form-grid">
              {ALERT_FIELDS.map((field) => (
                <div key={field.name}>
                  <Select
                    label={field.label}
                    name={field.name}
                    value={preferences[field.name] ? "enabled" : "disabled"}
                    onChange={handleChange}
                    options={ENABLED_OPTIONS}
                    disabled={loading}
                  />
                  <p>{field.description}</p>
                </div>
              ))}
            </div>

            <div className="settings-card-footer">
              <div className="settings-info">
                <CheckCircle2 size={16} />
                <span>
                  {hasChanges ? "You have unsaved changes." : "All notification preferences synced."}
                </span>
              </div>

              <Button type="submit" variant="primary" disabled={!hasChanges || saving || loading}>
                <Save size={16} />
                {saving ? "Saving..." : "Save Preferences"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export default Notifications;
