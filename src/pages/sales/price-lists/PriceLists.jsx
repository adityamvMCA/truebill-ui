import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Tags, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../../../components/common/Form/Button";
import EntitySearchPicker from "../../../components/common/EntitySearchPicker/EntitySearchPicker";
import StatusField from "../../../components/common/StatusField/StatusField";
import api from "../../../services/api";
import { priceListApi } from "../../../services/modules/enterpriseApi";

const productApi = api.products || api.product;

const fetchProductOptions = async ({ search, page, limit }) => {
  const res = await productApi.getAll({ search, page, limit, status: "ACTIVE" });
  const body = res?.data;
  const data = Array.isArray(body?.data) ? body.data : [];
  const total = Number(body?.pagination?.total ?? data.length);
  return { data, total };
};

const EMPTY_FORM = {
  _id: null,
  name: "",
  description: "",
  defaultDiscountPercent: "0",
  markupPercent: "0",
  isDefault: false,
  status: "ACTIVE",
  items: [],
};

export default function PriceLists() {
  const [lists, setLists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM });

  const loadLists = useCallback(async () => {
    try {
      setLoading(true);
      const res = await priceListApi.list();
      setLists(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load price lists");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLists();
  }, [loadLists]);

  const openEdit = (row) => {
    setForm({
      _id: row._id,
      name: row.name || "",
      description: row.description || "",
      defaultDiscountPercent: String(row.defaultDiscountPercent ?? 0),
      markupPercent: String(row.markupPercent ?? 0),
      isDefault: Boolean(row.isDefault),
      status: row.status || "ACTIVE",
      items: (row.items || []).map((it) => ({
        productId: String(it.productId),
        productName: it.productName || it.productCode || "Product",
        customRate: it.customRate !== null && it.customRate !== undefined ? String(it.customRate) : "",
        discountPercent: String(it.discountPercent ?? 0),
      })),
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Price list name is required");
      return;
    }
    try {
      setSaving(true);
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        defaultDiscountPercent: Number(form.defaultDiscountPercent) || 0,
        markupPercent: Number(form.markupPercent) || 0,
        isDefault: Boolean(form.isDefault),
        status: form.status,
        items: form.items
          .filter((it) => it.productId)
          .map((it) => ({
            productId: it.productId,
            customRate: it.customRate === "" ? null : Number(it.customRate),
            discountPercent: Number(it.discountPercent) || 0,
          })),
      };
      if (form._id) {
        await priceListApi.update(form._id, payload);
        toast.success("Price list updated");
      } else {
        await priceListApi.create(payload);
        toast.success("Price list created");
      }
      setShowForm(false);
      setForm({ ...EMPTY_FORM });
      await loadLists();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save price list");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ padding: 20, maxWidth: 1180, margin: "0 auto" }}>
      <div className="dl-header" style={{ flexWrap: "wrap", alignItems: "center", marginBottom: 18 }}>
        <div className="dl-header-content">
          <h1 style={{ fontSize: 22, display: "flex", alignItems: "center", gap: 8 }}>
            <Tags size={21} /> Price Lists &amp; Tier Pricing
          </h1>
          <p>
            Configure Wholesale, Distributor, VIP, or Standard rates matching each customer&apos;s Price List tier.
          </p>
        </div>
        <Button
          variant="primary"
          icon={Plus}
          onClick={() => {
            setForm({ ...EMPTY_FORM });
            setShowForm((v) => !v);
          }}
        >
          New Price List
        </Button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="dl-card"
          style={{ padding: 18, marginBottom: 18, display: "flex", flexDirection: "column", gap: 14 }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
            <div>
              <label className="form-label">Tier Name *</label>
              <input
                type="text"
                required
                className="form-input"
                placeholder="e.g. Wholesale, Distributor, VIP"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">Default Discount %</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                className="form-input"
                value={form.defaultDiscountPercent}
                onChange={(e) => setForm((p) => ({ ...p, defaultDiscountPercent: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">Markup / Markdown %</label>
              <input
                type="number"
                min="-90"
                max="500"
                step="0.01"
                className="form-input"
                value={form.markupPercent}
                onChange={(e) => setForm((p) => ({ ...p, markupPercent: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">Status</label>
              <select
                className="form-input"
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
          </div>

          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
            <input
              type="text"
              className="form-input"
              style={{ flex: "1 1 280px" }}
              placeholder="Optional description or customer segment notes"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(e) => setForm((p) => ({ ...p, isDefault: e.target.checked }))}
              />
              Set as default tier
            </label>
          </div>

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <label className="form-label" style={{ marginBottom: 0 }}>
                Product-Specific Rate Overrides (optional)
              </label>
              <Button
                variant="secondary"
                size="small"
                icon={Plus}
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    items: [...p.items, { productId: "", productName: "", customRate: "", discountPercent: "0" }],
                  }))
                }
              >
                Add Product Rule
              </Button>
            </div>

            {form.items.map((it, idx) => (
              <div
                key={idx}
                style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8, alignItems: "center" }}
              >
                <div style={{ flex: "2 1 260px", minWidth: 220 }}>
                  <EntitySearchPicker
                    placeholder="Search product..."
                    fetchOptions={fetchProductOptions}
                    getOptionId={(r) => String(r?._id || r?.id || "")}
                    getOptionLabel={(r) => r?.name || r?.productCode || "Product"}
                    getOptionSubtitle={(r) => [r?.productCode, `Std: ₹${r?.salePrice ?? 0}`].join(" · ")}
                    selectedIds={it.productId ? [it.productId] : []}
                    selectedLabel={it.productName}
                    onToggle={(id, rec) => {
                      const pid = id ? String(id) : "";
                      setForm((prev) => ({
                        ...prev,
                        items: prev.items.map((row, i) =>
                          i === idx
                            ? {
                                ...row,
                                productId: pid,
                                productName: pid && rec ? rec.name || rec.productCode : "",
                                customRate:
                                  pid && rec && row.customRate === "" ? String(rec.salePrice ?? "") : row.customRate,
                              }
                            : row,
                        ),
                      }));
                    }}
                    multiple={false}
                    pageSize={20}
                    debounceMs={300}
                  />
                </div>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-input"
                  style={{ flex: "1 1 120px", minWidth: 110 }}
                  placeholder="Custom Rate ₹"
                  value={it.customRate}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      items: prev.items.map((r, i) => (i === idx ? { ...r, customRate: e.target.value } : r)),
                    }))
                  }
                />
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  className="form-input"
                  style={{ flex: "1 1 110px", minWidth: 100 }}
                  placeholder="Line Disc %"
                  value={it.discountPercent}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      items: prev.items.map((r, i) => (i === idx ? { ...r, discountPercent: e.target.value } : r)),
                    }))
                  }
                />
                <Button
                  variant="secondary"
                  size="small"
                  icon={Trash2}
                  onClick={() =>
                    setForm((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }))
                  }
                />
              </div>
            ))}
          </div>

          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Button variant="secondary" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {form._id ? "Update Price List" : "Save Price List"}
            </Button>
          </div>
        </form>
      )}

      <div className="dl-card">
        {loading ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--text-secondary)" }}>
            Loading price lists...
          </div>
        ) : lists.length === 0 ? (
          <div style={{ padding: 28, textAlign: "center", color: "var(--text-secondary)" }}>
            No price lists yet. Click &quot;New Price List&quot; to set up tier pricing (e.g. Wholesale, VIP).
          </div>
        ) : (
          <div className="dl-table-wrapper">
            <table className="dl-table">
              <thead>
                <tr>
                  <th>Tier Name</th>
                  <th>Default Discount</th>
                  <th>Markup / Markdown</th>
                  <th>Product Overrides</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {lists.map((l) => (
                  <tr key={l._id}>
                    <td>
                      <strong>{l.name}</strong>
                      {l.isDefault && (
                        <span
                          style={{
                            marginLeft: 8,
                            fontSize: 11,
                            padding: "2px 6px",
                            borderRadius: 4,
                            background: "var(--primary-soft, #dcfce7)",
                            color: "var(--primary-color, #16a34a)",
                            fontWeight: 600,
                          }}
                        >
                          Default
                        </span>
                      )}
                      {l.description && (
                        <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>{l.description}</div>
                      )}
                    </td>
                    <td>{Number(l.defaultDiscountPercent || 0)}%</td>
                    <td>{Number(l.markupPercent || 0)}%</td>
                    <td>{l.items?.length || 0} item(s)</td>
                    <td>
                      <StatusField value={l.status} />
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <Button variant="secondary" size="small" icon={Pencil} onClick={() => openEdit(l)}>
                          Edit
                        </Button>
                        <Button
                          variant="danger"
                          size="small"
                          icon={Trash2}
                          onClick={async () => {
                            await priceListApi.remove(l._id);
                            toast.success("Price list deleted");
                            await loadLists();
                          }}
                        >
                          Delete
                        </Button>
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
