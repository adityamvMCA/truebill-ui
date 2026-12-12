import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Banknote, CheckCircle2, Plus, Send, XCircle } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../../components/common/Form/Button";
import EntitySearchPicker from "../../components/common/EntitySearchPicker/EntitySearchPicker";
import StatusField from "../../components/common/StatusField/StatusField";
import api from "../../services/api";
import { chequeApi } from "../../services/modules/enterpriseApi";

const formatInr = (paise) =>
  `₹${(Number(paise || 0) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const todayStr = () => new Date().toISOString().slice(0, 10);

export default function ChequesRegister() {
  const [cheques, setCheques] = useState([]);
  const [summary, setSummary] = useState({});
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [busyId, setBusyId] = useState("");

  const [form, setForm] = useState({
    chequeType: "RECEIVED",
    chequeNumber: "",
    chequeDate: todayStr(),
    partyId: "",
    partyLabel: "",
    bankAccountId: "",
    bankName: "",
    amount: "",
    linkedDocNumber: "",
    notes: "",
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [chqRes, bankRes] = await Promise.all([
        chequeApi.list(typeFilter ? { chequeType: typeFilter } : {}),
        api.banks.getAll({ status: "ACTIVE", limit: 100 }).catch(() => null),
      ]);
      setCheques(Array.isArray(chqRes?.data?.cheques) ? chqRes.data.cheques : []);
      setSummary(chqRes?.data?.summary || {});
      const bData = bankRes?.data?.data || bankRes?.data || [];
      setBanks(Array.isArray(bData) ? bData : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load cheques");
    } finally {
      setLoading(false);
    }
  }, [typeFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const fetchPartyOptions = useCallback(
    async ({ search, page, limit }) => {
      if (form.chequeType === "RECEIVED") {
        const res = await api.customers.getAll({ search, page, limit, status: "Active" });
        const d = res?.data?.data || [];
        return { data: d, total: Number(res?.data?.pagination?.total ?? d.length) };
      }
      const res = await api.suppliers.getAll({ search, page, limit, status: "Active" });
      const d = res?.data?.data || [];
      return { data: d, total: Number(res?.data?.pagination?.total ?? d.length) };
    },
    [form.chequeType],
  );

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.chequeNumber.trim() || !form.partyId || !form.amount) {
      toast.error("Cheque number, party, and amount are required");
      return;
    }
    try {
      setBusyId("create");
      await chequeApi.create({
        chequeType: form.chequeType,
        chequeNumber: form.chequeNumber.trim(),
        chequeDate: form.chequeDate,
        partyId: form.partyId,
        bankAccountId: form.bankAccountId || undefined,
        bankName: form.bankName.trim(),
        amount: Number(form.amount),
        linkedDocNumber: form.linkedDocNumber.trim(),
        notes: form.notes.trim(),
      });
      toast.success("PDC / Cheque recorded");
      setShowCreate(false);
      setForm({
        chequeType: "RECEIVED",
        chequeNumber: "",
        chequeDate: todayStr(),
        partyId: "",
        partyLabel: "",
        bankAccountId: "",
        bankName: "",
        amount: "",
        linkedDocNumber: "",
        notes: "",
      });
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create cheque record");
    } finally {
      setBusyId("");
    }
  };

  return (
    <div style={{ padding: 20, maxWidth: 1180, margin: "0 auto" }}>
      <div className="dl-header" style={{ flexWrap: "wrap", alignItems: "center", marginBottom: 16 }}>
        <div className="dl-header-content">
          <h1 style={{ fontSize: 22, display: "flex", alignItems: "center", gap: 8 }}>
            <Banknote size={21} /> Post-Dated Cheques (PDC) &amp; Cheque Register
          </h1>
          <p>Track received and issued cheques through Deposit, Clearance (auto-JV), or Bounce.</p>
        </div>
        <Button variant="primary" icon={Plus} onClick={() => setShowCreate((v) => !v)}>
          Record Cheque
        </Button>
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
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Pending Receivable PDC</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "var(--primary-color, #16a34a)" }}>
            {formatInr(summary.pendingReceivablePaise)}
          </div>
        </div>
        <div className="dl-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Pending Payable PDC</div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{formatInr(summary.pendingPayablePaise)}</div>
        </div>
        <div className="dl-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Due Within 7 Days</div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{summary.dueThisWeekCount || 0}</div>
        </div>
        <div className="dl-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Bounced Cheques</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#dc2626" }}>
            {summary.bouncedCount || 0}
          </div>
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
              <label className="form-label">Cheque Direction</label>
              <select
                className="form-input"
                value={form.chequeType}
                onChange={(e) =>
                  setForm((p) => ({ ...p, chequeType: e.target.value, partyId: "", partyLabel: "" }))
                }
              >
                <option value="RECEIVED">RECEIVED (From Customer)</option>
                <option value="ISSUED">ISSUED (To Supplier)</option>
              </select>
            </div>
            <div>
              <label className="form-label">
                {form.chequeType === "RECEIVED" ? "Customer *" : "Supplier *"}
              </label>
              <EntitySearchPicker
                placeholder={form.chequeType === "RECEIVED" ? "Search customer..." : "Search supplier..."}
                fetchOptions={fetchPartyOptions}
                getOptionId={(r) => String(r?._id || r?.id || "")}
                getOptionLabel={(r) => r?.customerName || r?.supplierName || "Party"}
                getOptionSubtitle={(r) => r?.customerCode || r?.supplierCode || ""}
                selectedIds={form.partyId ? [form.partyId] : []}
                selectedLabel={form.partyLabel}
                onToggle={(id, rec) => {
                  const pid = id ? String(id) : "";
                  setForm((p) => ({
                    ...p,
                    partyId: pid,
                    partyLabel: pid && rec ? rec.customerName || rec.supplierName : "",
                  }));
                }}
                multiple={false}
              />
            </div>
            <div>
              <label className="form-label">Cheque Number *</label>
              <input
                type="text"
                required
                className="form-input"
                value={form.chequeNumber}
                onChange={(e) => setForm((p) => ({ ...p, chequeNumber: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">Cheque Date *</label>
              <input
                type="date"
                required
                className="form-input"
                value={form.chequeDate}
                onChange={(e) => setForm((p) => ({ ...p, chequeDate: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">Amount (₹) *</label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                className="form-input"
                value={form.amount}
                onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">Company Bank Account</label>
              <select
                className="form-input"
                value={form.bankAccountId}
                onChange={(e) => setForm((p) => ({ ...p, bankAccountId: e.target.value }))}
              >
                <option value="">Select later on clearance</option>
                {banks.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.accountName} — {b.bankName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label">Drawer / Issuing Bank Name</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. HDFC Bank"
                value={form.bankName}
                onChange={(e) => setForm((p) => ({ ...p, bankName: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">Reference Invoice / Bill #</label>
              <input
                type="text"
                className="form-input"
                value={form.linkedDocNumber}
                onChange={(e) => setForm((p) => ({ ...p, linkedDocNumber: e.target.value }))}
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={busyId === "create"}>
              Save Cheque
            </Button>
          </div>
        </form>
      )}

      <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
        {[
          { label: "All", val: "" },
          { label: "Received (Customer)", val: "RECEIVED" },
          { label: "Issued (Supplier)", val: "ISSUED" },
        ].map((t) => (
          <Button
            key={t.val}
            variant={typeFilter === t.val ? "primary" : "secondary"}
            size="small"
            onClick={() => setTypeFilter(t.val)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      <div className="dl-card">
        {loading ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--text-secondary)" }}>
            Loading cheque register...
          </div>
        ) : cheques.length === 0 ? (
          <div style={{ padding: 28, textAlign: "center", color: "var(--text-secondary)" }}>
            No cheque records found. Click &quot;Record Cheque&quot; to add a received or issued PDC.
          </div>
        ) : (
          <div className="dl-table-wrapper">
            <table className="dl-table">
              <thead>
                <tr>
                  <th>Cheque #</th>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Party</th>
                  <th>Bank</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {cheques.map((c) => (
                  <tr key={c._id}>
                    <td>
                      <strong>{c.chequeNumber}</strong>
                      {c.linkedDocNumber && (
                        <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                          Ref: {c.linkedDocNumber}
                        </div>
                      )}
                    </td>
                    <td>{new Date(c.chequeDate).toLocaleDateString("en-IN")}</td>
                    <td>{c.chequeType}</td>
                    <td>{c.partyName}</td>
                    <td>{c.bankName || "—"}</td>
                    <td>
                      <strong>{formatInr(c.amountPaise)}</strong>
                    </td>
                    <td>
                      <StatusField value={c.status} />
                      {c.journalVoucherNumber && (
                        <div style={{ fontSize: 11, color: "#15803d" }}>{c.journalVoucherNumber}</div>
                      )}
                      {c.status === "BOUNCED" && c.bounceReason && (
                        <div style={{ fontSize: 11, color: "#dc2626" }}>{c.bounceReason}</div>
                      )}
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {c.status === "PENDING" && c.chequeType === "RECEIVED" && (
                          <Button
                            variant="secondary"
                            size="small"
                            icon={Send}
                            onClick={async () => {
                              await chequeApi.deposit(c._id);
                              toast.success("Marked as deposited");
                              await loadData();
                            }}
                          >
                            Deposit
                          </Button>
                        )}
                        {["PENDING", "DEPOSITED"].includes(c.status) && (
                          <>
                            <Button
                              variant="primary"
                              size="small"
                              icon={CheckCircle2}
                              loading={busyId === c._id}
                              onClick={async () => {
                                let bankAccountId = c.bankAccountId;
                                if (!bankAccountId && banks.length === 1) {
                                  bankAccountId = banks[0]._id;
                                }
                                if (!bankAccountId) {
                                  toast.error("Assign a company Bank account when recording the cheque or create one in Banks first");
                                  return;
                                }
                                try {
                                  setBusyId(c._id);
                                  await chequeApi.clear(c._id, { bankAccountId });
                                  toast.success("Cheque cleared & Journal Voucher posted");
                                  await loadData();
                                } catch (err) {
                                  toast.error(err?.response?.data?.message || "Failed to clear cheque");
                                } finally {
                                  setBusyId("");
                                }
                              }}
                            >
                              Clear &amp; Post JV
                            </Button>
                            <Button
                              variant="danger"
                              size="small"
                              icon={AlertCircle}
                              onClick={async () => {
                                await chequeApi.bounce(c._id, { bounceReason: "Dishonoured by bank" });
                                toast.success("Marked as bounced");
                                await loadData();
                              }}
                            >
                              Bounce
                            </Button>
                            <Button
                              variant="secondary"
                              size="small"
                              icon={XCircle}
                              onClick={async () => {
                                await chequeApi.cancel(c._id);
                                toast.success("Cheque cancelled");
                                await loadData();
                              }}
                            >
                              Cancel
                            </Button>
                          </>
                        )}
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
