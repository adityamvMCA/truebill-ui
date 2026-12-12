import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, PieChart, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../../components/common/Form/Button";
import StatusField from "../../components/common/StatusField/StatusField";
import { budgetApi } from "../../services/modules/enterpriseApi";

const formatInr = (paise) =>
  `₹${(Number(paise || 0) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const monthBounds = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const lastDay = new Date(y, now.getMonth() + 1, 0).getDate();
  return { start: `${y}-${m}-01`, end: `${y}-${m}-${String(lastDay).padStart(2, "0")}` };
};

export default function Budgets() {
  const [budgets, setBudgets] = useState([]);
  const [ledgers, setLedgers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);

  const bounds = monthBounds();
  const [form, setForm] = useState({
    name: "",
    periodType: "MONTHLY",
    startDate: bounds.start,
    endDate: bounds.end,
    ledgerId: "",
    allocatedAmount: "",
    alertThresholdPercent: "80",
    blockOnExceed: false,
    notes: "",
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await budgetApi.list();
      setBudgets(Array.isArray(res?.data?.budgets) ? res.data.budgets : []);
      setLedgers(Array.isArray(res?.data?.expenseLedgers) ? res.data.expenseLedgers : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load budgets");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.allocatedAmount) {
      toast.error("Budget name and allocated amount are required");
      return;
    }
    try {
      setSaving(true);
      await budgetApi.create({
        ...form,
        ledgerId: form.ledgerId || undefined,
        allocatedAmount: Number(form.allocatedAmount),
        alertThresholdPercent: Number(form.alertThresholdPercent) || 80,
      });
      toast.success("Budget created");
      setShowCreate(false);
      setForm({
        name: "",
        periodType: "MONTHLY",
        startDate: bounds.start,
        endDate: bounds.end,
        ledgerId: "",
        allocatedAmount: "",
        alertThresholdPercent: "80",
        blockOnExceed: false,
        notes: "",
      });
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save budget");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ padding: 20, maxWidth: 1180, margin: "0 auto" }}>
      <div className="dl-header" style={{ flexWrap: "wrap", alignItems: "center", marginBottom: 18 }}>
        <div className="dl-header-content">
          <h1 style={{ fontSize: 22, display: "flex", alignItems: "center", gap: 8 }}>
            <PieChart size={21} /> Expense Budgets &amp; Variance
          </h1>
          <p>Monitor live spending vs. allocated budgets by expense ledger with threshold alerts.</p>
        </div>
        <Button variant="primary" icon={Plus} onClick={() => setShowCreate((v) => !v)}>
          New Budget
        </Button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="dl-card"
          style={{ padding: 18, marginBottom: 18, display: "flex", flexDirection: "column", gap: 14 }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
            <div>
              <label className="form-label">Budget Name *</label>
              <input
                type="text"
                required
                className="form-input"
                placeholder="e.g. Marketing Q1 or Monthly Rent"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">Expense Ledger</label>
              <select
                className="form-input"
                value={form.ledgerId}
                onChange={(e) => setForm((p) => ({ ...p, ledgerId: e.target.value }))}
              >
                <option value="">All Expense Ledgers</option>
                {ledgers.map((l) => (
                  <option key={l._id} value={l._id}>
                    {l.name} ({l.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label">Allocated Amount (₹) *</label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                className="form-input"
                value={form.allocatedAmount}
                onChange={(e) => setForm((p) => ({ ...p, allocatedAmount: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">Period</label>
              <select
                className="form-input"
                value={form.periodType}
                onChange={(e) => setForm((p) => ({ ...p, periodType: e.target.value }))}
              >
                <option value="MONTHLY">MONTHLY</option>
                <option value="QUARTERLY">QUARTERLY</option>
                <option value="YEARLY">YEARLY</option>
              </select>
            </div>
            <div>
              <label className="form-label">Start Date</label>
              <input
                type="date"
                className="form-input"
                value={form.startDate}
                onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">End Date</label>
              <input
                type="date"
                className="form-input"
                value={form.endDate}
                onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">Alert At Utilization %</label>
              <input
                type="number"
                min="10"
                max="100"
                className="form-input"
                value={form.alertThresholdPercent}
                onChange={(e) => setForm((p) => ({ ...p, alertThresholdPercent: e.target.value }))}
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Save Budget
            </Button>
          </div>
        </form>
      )}

      <div className="dl-card">
        {loading ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--text-secondary)" }}>
            Computing actuals vs. budgets...
          </div>
        ) : budgets.length === 0 ? (
          <div style={{ padding: 28, textAlign: "center", color: "var(--text-secondary)" }}>
            No budgets defined yet. Click &quot;New Budget&quot; to track monthly or annual spend limits.
          </div>
        ) : (
          <div className="dl-table-wrapper">
            <table className="dl-table">
              <thead>
                <tr>
                  <th>Budget</th>
                  <th>Period</th>
                  <th>Allocated</th>
                  <th>Actual Spend</th>
                  <th>Remaining</th>
                  <th>Utilization</th>
                  <th>Health</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {budgets.map((b) => {
                  const pct = Math.min(100, Number(b.utilizationPercent || 0));
                  const barColor =
                    b.alertState === "EXCEEDED"
                      ? "#dc2626"
                      : b.alertState === "WARNING"
                        ? "#d97706"
                        : "var(--primary-color, #16a34a)";
                  return (
                    <tr key={b._id}>
                      <td>
                        <strong>{b.name}</strong>
                        <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                          {b.ledgerName || "All Expense Ledgers"}
                        </div>
                      </td>
                      <td>
                        <div>{b.periodType}</div>
                        <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                          {new Date(b.startDate).toLocaleDateString("en-IN")} –{" "}
                          {new Date(b.endDate).toLocaleDateString("en-IN")}
                        </div>
                      </td>
                      <td>{formatInr(b.allocatedAmountPaise)}</td>
                      <td>
                        <div>{formatInr(b.spentPaise)}</div>
                        {b.pendingPaise > 0 && (
                          <div style={{ fontSize: 11, color: "#d97706" }}>
                            Incl. {formatInr(b.pendingPaise)} pending approval
                          </div>
                        )}
                      </td>
                      <td style={{ color: b.remainingPaise < 0 ? "#dc2626" : "inherit", fontWeight: 600 }}>
                        {formatInr(b.remainingPaise)}
                      </td>
                      <td style={{ minWidth: 140 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                          {b.utilizationPercent}%
                        </div>
                        <div style={{ height: 7, background: "#e2e8f0", borderRadius: 99, overflow: "hidden" }}>
                          <div style={{ width: `${pct}%`, height: "100%", background: barColor }} />
                        </div>
                      </td>
                      <td>
                        {b.alertState === "OK" ? (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "#15803d", fontSize: 12, fontWeight: 600 }}>
                            <CheckCircle2 size={14} /> On Track
                          </span>
                        ) : (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: barColor, fontSize: 12, fontWeight: 600 }}>
                            <AlertTriangle size={14} /> <StatusField value={b.alertState} />
                          </span>
                        )}
                      </td>
                      <td>
                        <Button
                          variant="danger"
                          size="small"
                          icon={Trash2}
                          onClick={async () => {
                            await budgetApi.remove(b._id);
                            toast.success("Budget deleted");
                            await loadData();
                          }}
                        >
                          Delete
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
