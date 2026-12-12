import { useCallback, useEffect, useState } from "react";
import { Archive, Building2, Calculator, Plus } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../../components/common/Form/Button";
import StatusField from "../../components/common/StatusField/StatusField";
import { fixedAssetApi } from "../../services/modules/enterpriseApi";

const CATEGORIES = [
  "Computers & IT",
  "Plant & Machinery",
  "Furniture & Fixtures",
  "Vehicles",
  "Office Equipment",
  "Buildings",
  "Other",
];

const formatInr = (paise) =>
  `₹${(Number(paise || 0) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function FixedAssets() {
  const [assets, setAssets] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [busyKey, setBusyKey] = useState("");
  const [monthsToRun, setMonthsToRun] = useState("1");

  const [form, setForm] = useState({
    name: "",
    category: "Computers & IT",
    purchaseDate: new Date().toISOString().slice(0, 10),
    purchaseCost: "",
    salvageValue: "0",
    usefulLifeYears: "3",
    depreciationMethod: "WDV",
    depreciationRatePercent: "40",
    serialNumber: "",
    location: "",
    linkedPurchaseBillNumber: "",
  });

  const loadAssets = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fixedAssetApi.list();
      setAssets(Array.isArray(res?.data?.assets) ? res.data.assets : []);
      setSummary(res?.data?.summary || {});
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load fixed assets");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAssets();
  }, [loadAssets]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.purchaseCost) {
      toast.error("Asset name and purchase cost are required");
      return;
    }
    try {
      setBusyKey("create");
      await fixedAssetApi.create({
        ...form,
        purchaseCost: Number(form.purchaseCost),
        salvageValue: Number(form.salvageValue) || 0,
        usefulLifeYears: Number(form.usefulLifeYears) || 5,
        depreciationRatePercent: Number(form.depreciationRatePercent) || 40,
      });
      toast.success("Fixed asset registered");
      setShowCreate(false);
      setForm({
        name: "",
        category: "Computers & IT",
        purchaseDate: new Date().toISOString().slice(0, 10),
        purchaseCost: "",
        salvageValue: "0",
        usefulLifeYears: "3",
        depreciationMethod: "WDV",
        depreciationRatePercent: "40",
        serialNumber: "",
        location: "",
        linkedPurchaseBillNumber: "",
      });
      await loadAssets();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to register asset");
    } finally {
      setBusyKey("");
    }
  };

  return (
    <div style={{ padding: 20, maxWidth: 1180, margin: "0 auto" }}>
      <div className="dl-header" style={{ flexWrap: "wrap", alignItems: "center", marginBottom: 16 }}>
        <div className="dl-header-content">
          <h1 style={{ fontSize: 22, display: "flex", alignItems: "center", gap: 8 }}>
            <Building2 size={21} /> Fixed Assets &amp; Depreciation Register
          </h1>
          <p>Track capitalized assets, WDV/SLM depreciation schedules, and one-click Depreciation JV posting.</p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <select
            className="form-input"
            style={{ width: 130 }}
            value={monthsToRun}
            onChange={(e) => setMonthsToRun(e.target.value)}
            title="Periods to depreciate"
          >
            <option value="1">1 Month</option>
            <option value="3">1 Quarter (3m)</option>
            <option value="12">Full Year (12m)</option>
          </select>
          <Button
            variant="secondary"
            icon={Calculator}
            loading={busyKey === "dep"}
            onClick={async () => {
              try {
                setBusyKey("dep");
                const res = await fixedAssetApi.runDepreciation({ months: Number(monthsToRun) || 1 });
                toast.success(res?.data?.message || "Depreciation posted");
                await loadAssets();
              } catch (err) {
                toast.error(err?.response?.data?.message || "Failed to post depreciation");
              } finally {
                setBusyKey("");
              }
            }}
          >
            Post Depreciation JV
          </Button>
          <Button variant="primary" icon={Plus} onClick={() => setShowCreate((v) => !v)}>
            Add Fixed Asset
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
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Gross Block (Cost)</div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{formatInr(summary.totalCostPaise)}</div>
        </div>
        <div className="dl-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Accumulated Depreciation</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#d97706" }}>
            {formatInr(summary.totalAccumDepPaise)}
          </div>
        </div>
        <div className="dl-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Net Book Value (WDV)</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "var(--primary-color, #16a34a)" }}>
            {formatInr(summary.totalNbvPaise)}
          </div>
        </div>
        <div className="dl-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Est. Next Monthly Dep.</div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{formatInr(summary.monthlyEstimatePaise)}</div>
        </div>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="dl-card"
          style={{ padding: 18, marginBottom: 18, display: "flex", flexDirection: "column", gap: 14 }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
            <div>
              <label className="form-label">Asset Name *</label>
              <input
                type="text"
                required
                className="form-input"
                placeholder="e.g. Dell Latitude Laptop"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">Category</label>
              <select
                className="form-input"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label">Purchase Date *</label>
              <input
                type="date"
                required
                className="form-input"
                value={form.purchaseDate}
                onChange={(e) => setForm((p) => ({ ...p, purchaseDate: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">Purchase Cost (₹) *</label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                className="form-input"
                value={form.purchaseCost}
                onChange={(e) => setForm((p) => ({ ...p, purchaseCost: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">Salvage Value (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className="form-input"
                value={form.salvageValue}
                onChange={(e) => setForm((p) => ({ ...p, salvageValue: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">Depreciation Method</label>
              <select
                className="form-input"
                value={form.depreciationMethod}
                onChange={(e) => setForm((p) => ({ ...p, depreciationMethod: e.target.value }))}
              >
                <option value="WDV">WDV (Written Down Value)</option>
                <option value="SLM">SLM (Straight Line)</option>
              </select>
            </div>
            {form.depreciationMethod === "WDV" ? (
              <div>
                <label className="form-label">Annual Dep Rate %</label>
                <input
                  type="number"
                  min="0.1"
                  max="100"
                  step="0.1"
                  className="form-input"
                  value={form.depreciationRatePercent}
                  onChange={(e) => setForm((p) => ({ ...p, depreciationRatePercent: e.target.value }))}
                />
              </div>
            ) : (
              <div>
                <label className="form-label">Useful Life (Years)</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  className="form-input"
                  value={form.usefulLifeYears}
                  onChange={(e) => setForm((p) => ({ ...p, usefulLifeYears: e.target.value }))}
                />
              </div>
            )}
            <div>
              <label className="form-label">Location / Bill Ref</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Head Office / PB-012"
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={busyKey === "create"}>
              Register Asset
            </Button>
          </div>
        </form>
      )}

      <div className="dl-card">
        {loading ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--text-secondary)" }}>
            Loading fixed asset register...
          </div>
        ) : assets.length === 0 ? (
          <div style={{ padding: 28, textAlign: "center", color: "var(--text-secondary)" }}>
            No fixed assets registered yet. Click &quot;Add Fixed Asset&quot; to capitalize company assets.
          </div>
        ) : (
          <div className="dl-table-wrapper">
            <table className="dl-table">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Method &amp; Rate</th>
                  <th>Cost</th>
                  <th>Accum. Dep.</th>
                  <th>Net Book Value</th>
                  <th>Est. / Mo</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {assets.map((a) => (
                  <tr key={a._id}>
                    <td>
                      <strong>
                        {a.assetCode} — {a.name}
                      </strong>
                      <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                        {a.category} · Purchased {new Date(a.purchaseDate).toLocaleDateString("en-IN")}
                      </div>
                    </td>
                    <td>
                      {a.depreciationMethod === "WDV"
                        ? `WDV @ ${a.depreciationRatePercent}%`
                        : `SLM (${a.usefulLifeYears}y)`}
                    </td>
                    <td>{formatInr(a.purchaseCostPaise)}</td>
                    <td>{formatInr(a.accumulatedDepreciationPaise)}</td>
                    <td>
                      <strong>{formatInr(a.netBookValuePaise)}</strong>
                    </td>
                    <td>{formatInr(a.estimatedMonthlyDepPaise)}</td>
                    <td>
                      <StatusField value={a.status} />
                    </td>
                    <td>
                      {a.status === "ACTIVE" && (
                        <Button
                          variant="secondary"
                          size="small"
                          icon={Archive}
                          onClick={async () => {
                            await fixedAssetApi.dispose(a._id);
                            toast.success("Asset disposed");
                            await loadAssets();
                          }}
                        >
                          Dispose
                        </Button>
                      )}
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
