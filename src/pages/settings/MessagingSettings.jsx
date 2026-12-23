// import { useEffect, useMemo, useState } from "react";
// import toast from "react-hot-toast";
// import {
//   MessageCircle,
//   Mail,
//   Hand,
//   BadgeCheck,
//   Save,
//   RotateCcw,
//   Download,
//   Trash2,
//   Send,
//   IndianRupee,
//   AlertTriangle,
//   TrendingUp,
//   Search,
// } from "lucide-react";

// import Select from "../../components/common/Form/Select";
// import Button from "../../components/common/Form/Button";

// import {
//   DEFAULT_SETTINGS,
//   KIND_LABELS,
//   CHANNEL_LABELS,
//   useMessagingStore,
//   saveSettings,
//   clearLog,
//   formatInr,
// } from "../../utils/messagingStore";

// import "./MessagingSettings.css";
// import documentApi from "../../services/modules/documentApi";

// const PROVIDERS = [
//   { value: "meta", label: "Meta WhatsApp Cloud API" },
//   { value: "twilio", label: "Twilio" },
//   { value: "gupshup", label: "Gupshup" },
//   { value: "other", label: "Other provider" },
// ];

// const PERIODS = [
//   { key: "today", label: "Today" },
//   { key: "7d", label: "7 days" },
//   { key: "30d", label: "30 days" },
//   { key: "all", label: "All time" },
// ];

// const periodStart = (key) => {
//   const now = new Date();
//   if (key === "today")
//     return new Date(now.getFullYear(), now.getMonth(), now.getDate());
//   if (key === "7d") return new Date(now.getTime() - 7 * 86400000);
//   if (key === "30d") return new Date(now.getTime() - 30 * 86400000);
//   return null;
// };

// const fmtDateTime = (iso) =>
//   new Date(iso).toLocaleString("en-IN", {
//     day: "2-digit",
//     month: "short",
//     year: "numeric",
//     hour: "2-digit",
//     minute: "2-digit",
//   });

// const csvCell = (value) => {
//   let text = String(value ?? "");
//   if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
//   return `"${text.replace(/"/g, '""')}"`;
// };

// const sameSettings = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// function MessagingSettings() {
//   const { settings: saved, log } = useMessagingStore();

//   const [draft, setDraft] = useState(saved);
//   const [period, setPeriod] = useState("30d");
//   const [query, setQuery] = useState("");
//   const [visible, setVisible] = useState(25);

//   /* Keep the draft in sync when storage changes elsewhere */
//   useEffect(() => setDraft(saved), [saved]);

//   const hasChanges = !sameSettings(draft, saved);
//   const isBusiness = saved.mode === "business";

//   /* ---------------- Stats ---------------- */

//   const periodLog = useMemo(() => {
//     const start = periodStart(period);
//     return log.filter((entry) => !start || new Date(entry.at) >= start);
//   }, [log, period]);

//   const stats = useMemo(() => {
//     const sent = periodLog.filter((e) => e.status === "sent");
//     const failed = periodLog.filter((e) => e.status === "failed");
//     const business = sent.filter((e) => e.mode === "business");
//     const spend = business.reduce((sum, e) => sum + (e.costPaise || 0), 0);

//     const byRow = {};
//     for (const entry of sent) {
//       const key = `${entry.channel}:${entry.kind}`;
//       byRow[key] ||= {
//         channel: entry.channel,
//         kind: entry.kind,
//         count: 0,
//         cost: 0,
//       };
//       byRow[key].count += 1;
//       byRow[key].cost += entry.costPaise || 0;
//     }

//     return {
//       total: sent.length,
//       whatsapp: sent.filter((e) => e.channel === "whatsapp").length,
//       email: sent.filter((e) => e.channel === "email").length,
//       failed: failed.length,
//       businessCount: business.length,
//       manualCount: sent.length - business.length,
//       spend,
//       average: business.length ? Math.round(spend / business.length) : 0,
//       rows: Object.values(byRow).sort((a, b) => b.count - a.count),
//     };
//   }, [periodLog]);

//   const filteredLog = useMemo(() => {
//     const q = query.trim().toLowerCase();
//     if (!q) return periodLog;
//     return periodLog.filter((e) =>
//       [e.customerName, e.customerCode, e.invoiceNumber, e.to]
//         .join(" ")
//         .toLowerCase()
//         .includes(q),
//     );
//   }, [periodLog, query]);

//   /* ---------------- Actions ---------------- */

//   const setMode = (mode) => setDraft((d) => ({ ...d, mode }));

//   const setRate = (channel, kind, value) =>
//     setDraft((d) => ({
//       ...d,
//       rates: {
//         ...d.rates,
//         [channel]: {
//           ...d.rates[channel],
//           [kind]: value === "" ? 0 : Number(value),
//         },
//       },
//     }));

//   const [saving, setSaving] = useState(false);

//   const handleSave = async (event) => {
//     event.preventDefault();

//     if (
//       draft.mode === "business" &&
//       draft.businessNumber &&
//       draft.businessNumber.replace(/\D/g, "").length < 10
//     ) {
//       toast.error("Enter a valid business WhatsApp number.");
//       return;
//     }

//     setSaving(true);
//     try {
//       // Server first, so a failed save never looks like a successful one
//       await documentApi.saveMessagingSettings(draft);
//       saveSettings(draft);
//       toast.success("Messaging settings saved");
//     } catch (error) {
//       console.error(error);
//       toast.error(error?.response?.data?.message || "Unable to save settings");
//     } finally {
//       setSaving(false);
//     }
//   };

//   const restoreDefaults = () => {
//     setDraft({ ...DEFAULT_SETTINGS });
//     toast("Defaults restored. Click Save to keep them.");
//   };

//   const exportCsv = () => {
//     if (!filteredLog.length) {
//       toast.error("Nothing to export.");
//       return;
//     }

//     const header = [
//       "Date",
//       "Customer",
//       "Customer Code",
//       "Invoice",
//       "Channel",
//       "Type",
//       "To",
//       "Mode",
//       "Status",
//       "Cost (INR)",
//     ];

//     const rows = filteredLog.map((e) => [
//       fmtDateTime(e.at),
//       e.customerName,
//       e.customerCode,
//       e.invoiceNumber,
//       CHANNEL_LABELS[e.channel] || e.channel,
//       KIND_LABELS[e.kind] || e.kind,
//       e.to,
//       e.mode === "business" ? "Business API" : "Manual",
//       e.status,
//       ((e.costPaise || 0) / 100).toFixed(2),
//     ]);

//     const csv = [header, ...rows]
//       .map((row) => row.map(csvCell).join(","))
//       .join("\r\n");

//     const url = URL.createObjectURL(
//       new Blob([csv], { type: "text/csv;charset=utf-8" }),
//     );
//     const link = document.createElement("a");
//     link.href = url;
//     link.download = "message-usage.csv";
//     link.click();
//     URL.revokeObjectURL(url);
//   };

//   const handleClear = () => {
//     if (!log.length) return;
//     if (
//       window.confirm("Delete the entire sent-message history on this device?")
//     ) {
//       clearLog();
//       toast.success("History cleared");
//     }
//   };

//   /* ---------------- Render ---------------- */

//   return (
//     <div className="company-settings-page">
//       <div className="company-settings-header">
//         <div className="page-title-row">
//           <div className="page-title-icon">
//             <Send size={22} />
//           </div>
//           <div>
//             <h1>Messaging &amp; Share</h1>
//             <p>
//               Choose how invoices are sent and track every message and its cost
//             </p>
//           </div>
//         </div>

//         <div className="company-settings-header-actions">
//           <Button type="button" variant="secondary" onClick={restoreDefaults}>
//             <RotateCcw size={16} />
//             Restore Defaults
//           </Button>
//         </div>
//       </div>

//       <div className="company-settings-content">
//         {/* ---------------- Mode ---------------- */}
//         <form onSubmit={handleSave}>
//           <div className="settings-card">
//             <div className="settings-card-header">
//               <div className="settings-card-icon">
//                 <Send size={18} />
//               </div>
//               <div>
//                 <h2>Sending Method</h2>
//                 <p>Applies to every Share button in the app</p>
//               </div>
//             </div>

//             <div
//               className="msg-modes"
//               role="radiogroup"
//               aria-label="Sending method"
//             >
//               <button
//                 type="button"
//                 role="radio"
//                 aria-checked={draft.mode === "manual"}
//                 className={`msg-mode ${draft.mode === "manual" ? "active" : ""}`}
//                 onClick={() => setMode("manual")}
//               >
//                 <span className="msg-mode-icon msg-grey">
//                   <Hand size={20} />
//                 </span>
//                 <span className="msg-mode-text">
//                   <strong>Manual</strong>
//                   <small>
//                     Opens your own WhatsApp / Gmail with the message ready. You
//                     press send yourself. Free.
//                   </small>
//                 </span>
//               </button>

//               <button
//                 type="button"
//                 role="radio"
//                 aria-checked={draft.mode === "business"}
//                 className={`msg-mode ${draft.mode === "business" ? "active" : ""}`}
//                 onClick={() => setMode("business")}
//               >
//                 <span className="msg-mode-icon msg-green">
//                   <BadgeCheck size={20} />
//                 </span>
//                 <span className="msg-mode-text">
//                   <strong>Business Account API</strong>
//                   <small>
//                     Sends automatically from your business account, with the PDF
//                     attached. Charged per message.
//                   </small>
//                 </span>
//               </button>
//             </div>

//             {draft.mode === "business" && (
//               <>
//                 <div className="settings-form-grid msg-business-grid">
//                   <div>
//                     <Select
//                       label="Provider"
//                       name="provider"
//                       value={draft.provider}
//                       onChange={(e) =>
//                         setDraft((d) => ({ ...d, provider: e.target.value }))
//                       }
//                       options={PROVIDERS}
//                     />
//                   </div>

//                   <div className="msg-input">
//                     <label htmlFor="biz-number">Business WhatsApp number</label>
//                     <input
//                       id="biz-number"
//                       type="tel"
//                       inputMode="tel"
//                       placeholder="+91 98765 43210"
//                       value={draft.businessNumber}
//                       onChange={(e) =>
//                         setDraft((d) => ({
//                           ...d,
//                           businessNumber: e.target.value,
//                         }))
//                       }
//                     />
//                   </div>
//                 </div>

//                 <div className="msg-notice">
//                   <AlertTriangle size={16} />
//                   <span>
//                     Not connected yet. Messages are counted and costed here, but
//                     real delivery starts once the backend connects your
//                     provider.
//                   </span>
//                 </div>

//                 <h3 className="msg-subtitle">Cost per message (₹)</h3>
//                 <p className="msg-muted">
//                   Starting estimates only. Set these to your provider's actual
//                   rates. Gmail is usually free.
//                 </p>

//                 <div className="msg-table-wrap">
//                   <table className="msg-table msg-rates">
//                     <thead>
//                       <tr>
//                         <th>Message type</th>
//                         <th>WhatsApp</th>
//                         <th>Gmail</th>
//                       </tr>
//                     </thead>
//                     <tbody>
//                       {Object.keys(KIND_LABELS).map((kind) => (
//                         <tr key={kind}>
//                           <td>{KIND_LABELS[kind]}</td>
//                           {["whatsapp", "email"].map((channel) => (
//                             <td key={channel}>
//                               <div className="msg-rate-input">
//                                 <em>₹</em>
//                                 <input
//                                   type="number"
//                                   inputMode="decimal"
//                                   min="0"
//                                   step="0.01"
//                                   value={draft.rates[channel][kind]}
//                                   onChange={(e) =>
//                                     setRate(channel, kind, e.target.value)
//                                   }
//                                   aria-label={`${CHANNEL_LABELS[channel]} ${KIND_LABELS[kind]} rate`}
//                                 />
//                               </div>
//                             </td>
//                           ))}
//                         </tr>
//                       ))}
//                     </tbody>
//                   </table>
//                 </div>
//               </>
//             )}

//             <div className="settings-card-footer">
//               <div className="settings-info">
//                 <BadgeCheck size={16} />
//                 <span>
//                   {hasChanges
//                     ? "You have unsaved changes."
//                     : `Active: ${isBusiness ? "Business Account API" : "Manual"}`}
//                 </span>
//               </div>

//               <Button type="submit" variant="primary" disabled={!hasChanges}>
//                 <Save size={16} />
//                 Save Settings
//               </Button>
//             </div>
//           </div>
//         </form>

//         {/* ---------------- Usage ---------------- */}
//         <div className="settings-card">
//           <div className="settings-card-header msg-usage-head">
//             <div className="settings-card-icon">
//               <TrendingUp size={18} />
//             </div>
//             <div className="msg-grow">
//               <h2>Usage &amp; Cost</h2>
//               <p>
//                 {isBusiness
//                   ? "Messages sent and money spent on your Business API"
//                   : "Messages sent. Switch to Business API to track spend."}
//               </p>
//             </div>

//             <div className="msg-chips" role="tablist" aria-label="Period">
//               {PERIODS.map((p) => (
//                 <button
//                   key={p.key}
//                   type="button"
//                   role="tab"
//                   aria-selected={period === p.key}
//                   className={period === p.key ? "active" : ""}
//                   onClick={() => {
//                     setPeriod(p.key);
//                     setVisible(25);
//                   }}
//                 >
//                   {p.label}
//                 </button>
//               ))}
//             </div>
//           </div>

//           <div className="msg-stats">
//             <div className="msg-stat">
//               <span className="msg-stat-icon msg-blue">
//                 <Send size={18} />
//               </span>
//               <div>
//                 <small>Total sent</small>
//                 <strong>{stats.total}</strong>
//               </div>
//             </div>

//             <div className="msg-stat">
//               <span className="msg-stat-icon msg-green">
//                 <MessageCircle size={18} />
//               </span>
//               <div>
//                 <small>WhatsApp</small>
//                 <strong>{stats.whatsapp}</strong>
//               </div>
//             </div>

//             <div className="msg-stat">
//               <span className="msg-stat-icon msg-red">
//                 <Mail size={18} />
//               </span>
//               <div>
//                 <small>Gmail</small>
//                 <strong>{stats.email}</strong>
//               </div>
//             </div>

//             <div className="msg-stat">
//               <span className="msg-stat-icon msg-amber">
//                 <AlertTriangle size={18} />
//               </span>
//               <div>
//                 <small>Failed</small>
//                 <strong>{stats.failed}</strong>
//               </div>
//             </div>

//             {isBusiness && (
//               <>
//                 <div className="msg-stat msg-stat-spend">
//                   <span className="msg-stat-icon msg-purple">
//                     <IndianRupee size={18} />
//                   </span>
//                   <div>
//                     <small>Total spend</small>
//                     <strong>{formatInr(stats.spend)}</strong>
//                   </div>
//                 </div>

//                 <div className="msg-stat">
//                   <span className="msg-stat-icon msg-grey">
//                     <IndianRupee size={18} />
//                   </span>
//                   <div>
//                     <small>Avg cost / message</small>
//                     <strong>{formatInr(stats.average)}</strong>
//                   </div>
//                 </div>

//                 <div className="msg-stat">
//                   <span className="msg-stat-icon msg-green">
//                     <BadgeCheck size={18} />
//                   </span>
//                   <div>
//                     <small>Via Business API</small>
//                     <strong>{stats.businessCount}</strong>
//                   </div>
//                 </div>

//                 <div className="msg-stat">
//                   <span className="msg-stat-icon msg-grey">
//                     <Hand size={18} />
//                   </span>
//                   <div>
//                     <small>Sent manually</small>
//                     <strong>{stats.manualCount}</strong>
//                   </div>
//                 </div>
//               </>
//             )}
//           </div>

//           <h3 className="msg-subtitle">Breakdown</h3>

//           {stats.rows.length ? (
//             <div className="msg-table-wrap">
//               <table className="msg-table">
//                 <thead>
//                   <tr>
//                     <th>Channel</th>
//                     <th>Type</th>
//                     <th className="msg-num">Count</th>
//                     {isBusiness && <th className="msg-num">Cost</th>}
//                   </tr>
//                 </thead>
//                 <tbody>
//                   {stats.rows.map((row) => (
//                     <tr key={`${row.channel}-${row.kind}`}>
//                       <td>{CHANNEL_LABELS[row.channel]}</td>
//                       <td>{KIND_LABELS[row.kind]}</td>
//                       <td className="msg-num">{row.count}</td>
//                       {isBusiness && (
//                         <td className="msg-num">{formatInr(row.cost)}</td>
//                       )}
//                     </tr>
//                   ))}
//                 </tbody>
//               </table>
//             </div>
//           ) : (
//             <p className="msg-empty">No messages in this period yet.</p>
//           )}
//         </div>

//         {/* ---------------- Log ---------------- */}
//         <div className="settings-card">
//           <div className="settings-card-header msg-usage-head">
//             <div className="settings-card-icon">
//               <Send size={18} />
//             </div>
//             <div className="msg-grow">
//               <h2>Sent Messages</h2>
//               <p>Every message sent from the Share button on this device</p>
//             </div>

//             <div className="msg-log-actions">
//               <Button type="button" variant="secondary" onClick={exportCsv}>
//                 <Download size={16} />
//                 Export
//               </Button>
//               <Button type="button" variant="secondary" onClick={handleClear}>
//                 <Trash2 size={16} />
//                 Clear
//               </Button>
//             </div>
//           </div>

//           <div className="msg-search">
//             <Search size={16} />
//             <input
//               type="search"
//               placeholder="Search customer, invoice, number..."
//               value={query}
//               onChange={(e) => {
//                 setQuery(e.target.value);
//                 setVisible(25);
//               }}
//             />
//           </div>

//           {filteredLog.length ? (
//             <>
//               <div className="msg-table-wrap">
//                 <table className="msg-table">
//                   <thead>
//                     <tr>
//                       <th>Date</th>
//                       <th>Customer</th>
//                       <th>Invoice</th>
//                       <th>Channel</th>
//                       <th>Type</th>
//                       <th>To</th>
//                       <th>Mode</th>
//                       <th>Status</th>
//                       {isBusiness && <th className="msg-num">Cost</th>}
//                     </tr>
//                   </thead>
//                   <tbody>
//                     {filteredLog.slice(0, visible).map((e) => (
//                       <tr key={e.id}>
//                         <td>{fmtDateTime(e.at)}</td>
//                         <td>
//                           <strong>{e.customerName || "N/A"}</strong>
//                           <small>{e.customerCode}</small>
//                         </td>
//                         <td>{e.invoiceNumber || "N/A"}</td>
//                         <td>{CHANNEL_LABELS[e.channel] || e.channel}</td>
//                         <td>{KIND_LABELS[e.kind] || e.kind}</td>
//                         <td>{e.to}</td>
//                         <td>
//                           {e.mode === "business" ? "Business API" : "Manual"}
//                         </td>
//                         <td>
//                           <span className={`msg-pill msg-pill-${e.status}`}>
//                             {e.status === "sent" ? "Sent" : "Failed"}
//                           </span>
//                         </td>
//                         {isBusiness && (
//                           <td className="msg-num">{formatInr(e.costPaise)}</td>
//                         )}
//                       </tr>
//                     ))}
//                   </tbody>
//                 </table>
//               </div>

//               {visible < filteredLog.length && (
//                 <div className="msg-more">
//                   <Button
//                     type="button"
//                     variant="secondary"
//                     onClick={() => setVisible((v) => v + 25)}
//                   >
//                     Show more ({filteredLog.length - visible} left)
//                   </Button>
//                 </div>
//               )}
//             </>
//           ) : (
//             <p className="msg-empty">No messages found.</p>
//           )}

//           <p className="msg-muted msg-foot-note">
//             History is stored in this browser only (last 1,000 messages). Costs
//             are estimates from your rate card, so your provider's invoice is the
//             final figure. In Manual mode a message is logged when the app opens,
//             because the app cannot know whether you pressed send.
//           </p>
//         </div>
//       </div>
//     </div>
//   );
// }

// export default MessagingSettings;


import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  MessageCircle,
  Mail,
  Hand,
  BadgeCheck,
  Save,
  RotateCcw,
  Download,
  Trash2,
  Send,
  IndianRupee,
  AlertTriangle,
  TrendingUp,
  Search,
} from "lucide-react";

import Select from "../../components/common/Form/Select";
import Button from "../../components/common/Form/Button";

import {
  DEFAULT_SETTINGS,
  KIND_LABELS,
  CHANNEL_LABELS,
  useMessagingStore,
  saveSettings,
  clearLog,
  formatInr,
} from "../../utils/messagingStore";

import "./MessagingSettings.css";
import documentApi from "../../services/modules/documentApi";
import shareApi from "../../services/modules/shareApi";
import { developerWhatsAppApi } from "../../services/modules/enterpriseApi";
import useAuth from "../../hooks/useAuth";

const BASE_PROVIDERS = [
  { value: "meta", label: "Meta WhatsApp Cloud API" },
  { value: "twilio", label: "Twilio" },
  { value: "gupshup", label: "Gupshup" },
  { value: "other", label: "Other provider" },
];

const DEFAULT_PROVIDER_OPTION = {
  value: "truebill_default",
  label: "TrueBill Default API (.env)",
};

const PERIODS = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "this_month", label: "This month" },
  { key: "last_month", label: "Last month" },
  { key: "all", label: "All time" },
];

const periodStart = (key) => {
  const now = new Date();
  if (key === "today")
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (key === "7d") return new Date(now.getTime() - 7 * 86400000);
  if (key === "30d") return new Date(now.getTime() - 30 * 86400000);
  return null;
};

const fmtDateTime = (iso) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const csvCell = (value) => {
  let text = String(value ?? "");
  if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

const sameSettings = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function MessagingSettings() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isDeveloper = user?.platformRole === "developer";
  const { settings: saved } = useMessagingStore();

  const [draft, setDraft] = useState(saved);
  const [period, setPeriod] = useState("30d");
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(25);
  const [serverStats, setServerStats] = useState(null);
  const [messagingBilling, setMessagingBilling] = useState(null);
  const [serverLogs, setServerLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tokenSaved, setTokenSaved] = useState(false);
  const [useDefaultNumber, setUseDefaultNumber] = useState(false);
  const [savedUseDefaultNumber, setSavedUseDefaultNumber] = useState(false);
  const [whatsappEnabled, setWhatsappEnabled] = useState(true);
  const [savedWhatsappEnabled, setSavedWhatsappEnabled] = useState(true);
  const [moduleCatalog, setModuleCatalog] = useState([]);
  const [moduleRules, setModuleRules] = useState({});
  const [savedModuleRules, setSavedModuleRules] = useState({});
  const [moduleFilter, setModuleFilter] = useState("ALL");

  // Developer-only default TrueBill WhatsApp assignment state
  const [devTenants, setDevTenants] = useState([]);
  const [devDefaultInfo, setDevDefaultInfo] = useState({ configured: false, defaultNumber: "" });
  const [devSelectedTenantId, setDevSelectedTenantId] = useState("");
  const [devUseDefault, setDevUseDefault] = useState(true);
  const [devSaving, setDevSaving] = useState(false);
  const [devLoading, setDevLoading] = useState(false);

  /* Keep the draft in sync when storage changes elsewhere */
  useEffect(() => setDraft(saved), [saved]);

  /* The server only tells us whether a token exists, never the token itself */
  useEffect(() => {
    documentApi
      .getMessagingSettings()
      .then((res) => {
        const body = res?.data ?? res;
        const srv = body?.settings || {};
        setTokenSaved(Boolean(srv?.whatsapp?.hasToken));
        const isDefault = Boolean(srv?.useDefaultNumber || srv?.provider === "truebill_default");
        setUseDefaultNumber(isDefault);
        setSavedUseDefaultNumber(isDefault);
        if (srv?.mode === "business") {
          const nextProvider = isDefault ? "truebill_default" : srv.provider || saved.provider || "meta";
          if (saved?.mode !== "business" || saved?.provider !== nextProvider) {
            saveSettings({
              ...saved,
              mode: "business",
              provider: nextProvider,
              businessNumber: srv.businessNumber || saved.businessNumber || "",
            });
          }
        }
        const waOn = srv.whatsappEnabled !== false;
        setWhatsappEnabled(waOn);
        setSavedWhatsappEnabled(waOn);
        if (Array.isArray(srv.catalog)) setModuleCatalog(srv.catalog);
        if (srv.moduleRules && typeof srv.moduleRules === "object") {
          setModuleRules(srv.moduleRules);
          setSavedModuleRules(srv.moduleRules);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isDeveloper) return;
    setDevLoading(true);
    developerWhatsAppApi
      .listTenants()
      .then((res) => {
        const d = res?.data || {};
        const list = d.tenants || [];
        setDevTenants(list);
        setDevDefaultInfo(d.defaultPlatform || { configured: false, defaultNumber: "" });
        if (list.length > 0 && !devSelectedTenantId) {
          setDevSelectedTenantId(String(list[0]._id));
          setDevUseDefault(Boolean(list[0].useDefaultNumber));
        }
      })
      .catch(() => {})
      .finally(() => setDevLoading(false));
  }, [isDeveloper]);

  const handleDeveloperSaveDefault = async () => {
    if (!devSelectedTenantId) {
      toast.error("Please select a tenant first");
      return;
    }
    try {
      setDevSaving(true);
      const res = await developerWhatsAppApi.updateTenantDefault(devSelectedTenantId, {
        useDefaultNumber: Boolean(devUseDefault),
      });
      const updated = res?.data?.tenant;
      if (updated) {
        setDevTenants((prev) =>
          prev.map((t) => (String(t._id) === String(updated._id) ? { ...t, ...updated } : t)),
        );
        const activeTenantId =
          localStorage.getItem("selectedTenantId") ||
          sessionStorage.getItem("selectedTenantId") ||
          user?.tenant?.id ||
          user?.tenantId ||
          "";
        if (String(updated._id) === String(activeTenantId)) {
          const nextDefault = Boolean(updated.useDefaultNumber);
          setUseDefaultNumber(nextDefault);
          setSavedUseDefaultNumber(nextDefault);
          const nextProvider = nextDefault ? "truebill_default" : "meta";
          setDraft((d) => ({
            ...d,
            mode: nextDefault ? "business" : d.mode,
            provider: nextProvider,
            businessNumber: updated.businessNumber || d.businessNumber || "",
          }));
          if (nextDefault) {
            saveSettings({
              ...saved,
              mode: "business",
              provider: nextProvider,
              businessNumber: updated.businessNumber || saved.businessNumber || "",
            });
          }
        }
      }
      toast.success(res?.data?.message || "Default TrueBill WhatsApp setting saved");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update tenant WhatsApp default");
    } finally {
      setDevSaving(false);
    }
  };

  const isDefaultProvider = Boolean(useDefaultNumber || draft.provider === "truebill_default");
  const providerOptions = useMemo(
    () =>
      isDeveloper || isDefaultProvider
        ? [DEFAULT_PROVIDER_OPTION, ...BASE_PROVIDERS]
        : BASE_PROVIDERS,
    [isDeveloper, isDefaultProvider],
  );

  const hasChanges =
    !sameSettings(draft, saved) ||
    useDefaultNumber !== savedUseDefaultNumber ||
    whatsappEnabled !== savedWhatsappEnabled ||
    JSON.stringify(moduleRules) !== JSON.stringify(savedModuleRules);
  const isBusiness = saved.mode === "business" || isDefaultProvider;

  /* ---------------- Server Usage & Sent Logs ---------------- */

  const loadUsageAndLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const [statsRes, logsRes] = await Promise.all([
        shareApi.stats(period),
        shareApi.logs({
          period,
          limit: 100,
          ...(query.trim() ? { search: query.trim() } : {}),
        }),
      ]);
      if (statsRes?.data?.success) {
        setServerStats(statsRes.data.data || null);
        setMessagingBilling(statsRes.data.messagingBilling || null);
      }
      if (logsRes?.data?.success) {
        setServerLogs(Array.isArray(logsRes.data.data) ? logsRes.data.data : []);
      }
    } catch {
      /* ignore transient fetch errors */
    } finally {
      setLogsLoading(false);
    }
  }, [period, query]);

  useEffect(() => {
    loadUsageAndLogs();
  }, [loadUsageAndLogs]);

  const stats = useMemo(() => {
    const s = serverStats || {};
    return {
      total: s.total || 0,
      whatsapp: s.whatsapp || 0,
      email: s.email || 0,
      failed: s.failed || 0,
      businessCount: s.businessCount || 0,
      manualCount: s.manualCount || 0,
      spend: s.spendPaise || 0,
      average: s.averagePaise || 0,
      rows: Array.isArray(s.breakdown)
        ? s.breakdown.map((b) => ({
            channel: b.channel,
            kind: b.kind,
            count: b.count,
            cost: b.costPaise || 0,
          }))
        : [],
    };
  }, [serverStats]);

  const showCostCols = isBusiness || stats.spend > 0 || stats.businessCount > 0;

  const filteredLog = useMemo(
    () =>
      serverLogs.map((e) => ({
        id: e._id || e.id,
        at: e.createdAt || e.at,
        customerName: e.customerName,
        customerCode: e.customerCode,
        invoiceNumber: e.invoiceNumber,
        channel: e.channel,
        kind: e.kind,
        to: e.to,
        mode: e.mode || "business",
        status: e.status || "sent",
        costPaise: e.costPaise || 0,
        billed: Boolean(e.billedInPaymentId),
      })),
    [serverLogs],
  );

  /* ---------------- Actions ---------------- */

  const setMode = (mode) => setDraft((d) => ({ ...d, mode }));

  const setRate = (channel, kind, value) =>
    setDraft((d) => ({
      ...d,
      rates: {
        ...d.rates,
        [channel]: {
          ...d.rates[channel],
          [kind]: value === "" ? 0 : Number(value),
        },
      },
    }));

  const setWhatsapp = (field, value) =>
    setDraft((d) => ({ ...d, whatsapp: { ...d.whatsapp, [field]: value } }));

  const handleSave = async (event) => {
    event.preventDefault();

    const wa = draft.whatsapp || {};
    const phoneId = (wa.phoneNumberId || "").trim();
    const token = (wa.accessToken || "").trim();

    if (
      draft.mode === "business" &&
      draft.businessNumber &&
      draft.businessNumber.replace(/\D/g, "").length < 10
    ) {
      toast.error("Enter a valid business WhatsApp number.");
      return;
    }

    if (draft.mode === "business" && draft.provider === "meta" && !isDefaultProvider) {
      if (!phoneId) {
        toast.error("Enter your WhatsApp Phone Number ID.");
        return;
      }
      if (!tokenSaved && !token) {
        toast.error("Enter your WhatsApp access token.");
        return;
      }
    }

    setSaving(true);
    try {
      // Server first, so a failed save never looks like a successful one.
      // The server tests the token with Meta and rejects a bad one.
      const res = await documentApi.saveMessagingSettings({
        ...draft,
        whatsappEnabled,
        ...(isDeveloper ? { useDefaultNumber: isDefaultProvider } : {}),
        moduleRules,
        whatsapp: isDefaultProvider ? {} : { phoneNumberId: phoneId, accessToken: token },
      });

      const updatedSrv = res?.data?.settings;
      if (updatedSrv) {
        const nextDef = Boolean(updatedSrv.useDefaultNumber || updatedSrv.provider === "truebill_default");
        setUseDefaultNumber(nextDef);
        setSavedUseDefaultNumber(nextDef);
      }
      if (updatedSrv?.moduleRules) {
        setModuleRules(updatedSrv.moduleRules);
        setSavedModuleRules(updatedSrv.moduleRules);
      } else {
        setSavedModuleRules(moduleRules);
      }
      setSavedWhatsappEnabled(whatsappEnabled);

      // Never store the token in the browser
      saveSettings({
        ...draft,
        provider: isDefaultProvider ? "truebill_default" : draft.provider,
        whatsapp: isDefaultProvider ? {} : { phoneNumberId: phoneId },
      });
      if (!isDefaultProvider && token) setTokenSaved(true);
      toast.success("Messaging settings saved");
    } catch (error) {
      console.error(error);
      toast.error(error?.response?.data?.message || "Unable to save settings");
    } finally {
      setSaving(false);
    }
  };

  const restoreDefaults = () => {
    setDraft({ ...DEFAULT_SETTINGS });
    toast("Defaults restored. Click Save to keep them.");
  };

  const exportCsv = () => {
    if (!filteredLog.length) {
      toast.error("Nothing to export.");
      return;
    }

    const header = [
      "Date",
      "Customer",
      "Customer Code",
      "Invoice",
      "Channel",
      "Type",
      "To",
      "Mode",
      "Status",
      "Cost (INR)",
    ];

    const rows = filteredLog.map((e) => [
      fmtDateTime(e.at),
      e.customerName,
      e.customerCode,
      e.invoiceNumber,
      CHANNEL_LABELS[e.channel] || e.channel,
      KIND_LABELS[e.kind] || e.kind,
      e.to,
      e.mode === "business" ? "Business API" : "Manual",
      e.status,
      ((e.costPaise || 0) / 100).toFixed(2),
    ]);

    const csv = [header, ...rows]
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n");

    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "message-usage.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    clearLog();
    setQuery("");
    loadUsageAndLogs();
    toast.success("Refreshed server message logs");
  };

  /* ---------------- Render ---------------- */

  return (
    <div className="company-settings-page">
      <div className="company-settings-header">
        <div className="page-title-row">
          <div className="page-title-icon">
            <Send size={22} />
          </div>
          <div>
            <h1>Messaging &amp; Share</h1>
            <p>
              Choose how invoices are sent and track every message and its cost
            </p>
          </div>
        </div>

        <div className="company-settings-header-actions">
          <Button type="button" variant="secondary" onClick={restoreDefaults}>
            <RotateCcw size={16} />
            Restore Defaults
          </Button>
        </div>
      </div>

      <div className="company-settings-content">
        {isDeveloper && (
          <div className="settings-card" style={{ marginBottom: 18, borderColor: "#bbf7d0" }}>
            <div className="settings-card-header">
              <div className="settings-card-icon" style={{ background: "#dcfce7", color: "#15803d" }}>
                <MessageCircle size={18} />
              </div>
              <div>
                <h2>Developer Only — Assign Default TrueBill WhatsApp Number</h2>
                <p>
                  Select any tenant / tender below to route their Business WhatsApp messages through TrueBill&apos;s default WhatsApp mobile number
                  {devDefaultInfo.defaultNumber ? ` (${devDefaultInfo.defaultNumber})` : ""}. Only visible to Developers.
                </p>
              </div>
            </div>

            <div className="settings-form-grid" style={{ alignItems: "end" }}>
              <div>
                <label className="form-label">Select Tenant / Tender</label>
                <select
                  className="form-input"
                  value={devSelectedTenantId}
                  disabled={devLoading}
                  onChange={(e) => {
                    const id = e.target.value;
                    setDevSelectedTenantId(id);
                    const found = devTenants.find((t) => String(t._id) === String(id));
                    setDevUseDefault(Boolean(found?.useDefaultNumber));
                  }}
                >
                  {devTenants.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.businessName} {t.clientCode ? `(${t.clientCode})` : ""} — {t.useDefaultNumber ? "Using TrueBill Default" : t.hasOwnCredentials ? "Own Meta API" : "Manual"}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "8px 0" }}>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={Boolean(devUseDefault)}
                    onChange={(e) => setDevUseDefault(e.target.checked)}
                  />
                  <span>Use Default TrueBill WhatsApp Number</span>
                </label>

                <Button
                  type="button"
                  variant="primary"
                  disabled={devSaving || devLoading || !devSelectedTenantId}
                  onClick={handleDeveloperSaveDefault}
                >
                  <Save size={16} />
                  {devSaving ? "Saving..." : "Save Default Number"}
                </Button>
              </div>
            </div>

            {!devDefaultInfo.configured && (
              <div className="msg-notice" style={{ marginTop: 10 }}>
                <AlertTriangle size={16} />
                <span>
                  Server env <code>PHONE_NUMBER_ID</code> or <code>WHATSAPP_TOKEN</code> is not set yet. Configure them on your TrueBill backend env so default sending succeeds.
                </span>
              </div>
            )}
          </div>
        )}

        {/* ---------------- Mode ---------------- */}
        <form onSubmit={handleSave}>
          <div className="settings-card">
            <div className="settings-card-header">
              <div className="settings-card-icon">
                <Send size={18} />
              </div>
              <div>
                <h2>Sending Method</h2>
                <p>Applies to every Share button in the app</p>
              </div>
            </div>

            <div
              className="msg-modes"
              role="radiogroup"
              aria-label="Sending method"
            >
              <button
                type="button"
                role="radio"
                aria-checked={draft.mode === "manual"}
                className={`msg-mode ${draft.mode === "manual" ? "active" : ""}`}
                onClick={() => setMode("manual")}
              >
                <span className="msg-mode-icon msg-grey">
                  <Hand size={20} />
                </span>
                <span className="msg-mode-text">
                  <strong>Manual</strong>
                  <small>
                    Opens your own WhatsApp / Gmail with the message ready. You
                    press send yourself. Free.
                  </small>
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={draft.mode === "business"}
                className={`msg-mode ${draft.mode === "business" ? "active" : ""}`}
                onClick={() => setMode("business")}
              >
                <span className="msg-mode-icon msg-green">
                  <BadgeCheck size={20} />
                </span>
                <span className="msg-mode-text">
                  <strong>Business Account API</strong>
                  <small>
                    Sends automatically from your business account, with the PDF
                    attached. Charged per message.
                  </small>
                </span>
              </button>
            </div>

            {draft.mode === "business" && (
              <>
                <div className="settings-form-grid msg-business-grid">
                  <div>
                    <Select
                      label="Provider"
                      name="provider"
                      value={isDefaultProvider ? "truebill_default" : draft.provider}
                      disabled={!isDeveloper && useDefaultNumber}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (isDeveloper) {
                          setUseDefaultNumber(val === "truebill_default");
                        }
                        setDraft((d) => ({ ...d, provider: val }));
                      }}
                      options={providerOptions}
                    />
                  </div>

                  <div className="msg-input">
                    <label htmlFor="biz-number">Business WhatsApp number</label>
                    <input
                      id="biz-number"
                      type="tel"
                      inputMode="tel"
                      placeholder="+91 98765 43210"
                      value={draft.businessNumber}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          businessNumber: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                {draft.provider === "meta" && !isDefaultProvider && (
                  <div className="settings-form-grid msg-business-grid">
                    <div className="msg-input">
                      <label htmlFor="wa-phone-id">
                        WhatsApp Phone Number ID
                      </label>
                      <input
                        id="wa-phone-id"
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="1150718334788107"
                        value={draft.whatsapp?.phoneNumberId || ""}
                        onChange={(e) =>
                          setWhatsapp("phoneNumberId", e.target.value)
                        }
                      />
                    </div>

                    <div className="msg-input">
                      <label htmlFor="wa-token">Access token</label>
                      <input
                        id="wa-token"
                        type="password"
                        autoComplete="new-password"
                        placeholder={
                          tokenSaved
                            ? "Saved. Leave blank to keep it"
                            : "Paste your permanent token"
                        }
                        value={draft.whatsapp?.accessToken || ""}
                        onChange={(e) =>
                          setWhatsapp("accessToken", e.target.value)
                        }
                      />
                    </div>
                  </div>
                )}

                <div className="msg-notice">
                  <AlertTriangle size={16} />
                  <span>
                    {isDefaultProvider
                      ? "Connected via TrueBill Default WhatsApp API (uses backend .env WHATSAPP_TOKEN & PHONE_NUMBER_ID). Own Meta credentials are not required."
                      : tokenSaved
                        ? "Connected. Messages are sent from your business account and the token is stored encrypted on the server."
                        : "Not connected yet. Enter the Phone Number ID and a permanent System User token from Meta, then save."}
                  </span>
                </div>

                <h3 className="msg-subtitle">Cost per message (₹)</h3>
                <p className="msg-muted">
                  Starting estimates only. Set these to your provider's actual
                  rates. Gmail is usually free.
                </p>

                <div className="msg-table-wrap">
                  <table className="msg-table msg-rates">
                    <thead>
                      <tr>
                        <th>Message type</th>
                        <th>WhatsApp</th>
                        <th>Gmail</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.keys(KIND_LABELS).map((kind) => (
                        <tr key={kind}>
                          <td>{KIND_LABELS[kind]}</td>
                          {["whatsapp", "email"].map((channel) => (
                            <td key={channel}>
                              <div className="msg-rate-input">
                                <em>₹</em>
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  min="0"
                                  step="0.01"
                                  value={draft.rates[channel][kind]}
                                  onChange={(e) =>
                                    setRate(channel, kind, e.target.value)
                                  }
                                  aria-label={`${CHANNEL_LABELS[channel]} ${KIND_LABELS[kind]} rate`}
                                />
                              </div>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            <div className="settings-card-footer">
              <div className="settings-info">
                <BadgeCheck size={16} />
                <span>
                  {hasChanges
                    ? "You have unsaved changes."
                    : `Active: ${isBusiness ? "Business Account API" : "Manual"}`}
                </span>
              </div>

              <Button
                type="submit"
                variant="primary"
                disabled={!hasChanges || saving}
              >
                <Save size={16} />
                {saving ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </div>

          {/* ---------------- Per-Module WhatsApp Controls ---------------- */}
          {moduleCatalog.length > 0 && (
            <div className="settings-card" style={{ marginTop: 18 }}>
              <div className="settings-card-header msg-usage-head">
                <div className="settings-card-icon">
                  <MessageCircle size={18} />
                </div>
                <div className="msg-grow">
                  <h2>WhatsApp Modules &amp; Templates</h2>
                  <p>
                    Enable or disable WhatsApp per document type, toggle automatic sending, and use the Sales Invoice visual format across modules.
                  </p>
                </div>

                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: "pointer",
                    padding: "6px 12px",
                    borderRadius: 8,
                    background: whatsappEnabled ? "#dcfce7" : "#fee2e2",
                    color: whatsappEnabled ? "#166534" : "#991b1b",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={whatsappEnabled}
                    onChange={(e) => setWhatsappEnabled(e.target.checked)}
                  />
                  {whatsappEnabled ? "Master WhatsApp ON" : "Master WhatsApp OFF"}
                </label>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 12,
                }}
              >
                <div className="msg-chips">
                  {["ALL", "Sales", "Purchase", "Accounting"].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={moduleFilter === cat ? "active" : ""}
                      onClick={() => setModuleFilter(cat)}
                    >
                      {cat === "ALL" ? "All Modules" : cat}
                    </button>
                  ))}
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Button
                    type="button"
                    variant="secondary"
                    size="small"
                    onClick={() => {
                      setModuleRules((prev) => {
                        const next = { ...prev };
                        moduleCatalog.forEach((m) => {
                          next[m.key] = { ...(next[m.key] || {}), enabled: true };
                        });
                        return next;
                      });
                    }}
                  >
                    Enable All
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="small"
                    onClick={() => {
                      setModuleRules((prev) => {
                        const next = { ...prev };
                        moduleCatalog.forEach((m) => {
                          next[m.key] = { ...(next[m.key] || {}), enabled: false, autoSend: false };
                        });
                        return next;
                      });
                    }}
                  >
                    Disable All
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="small"
                    onClick={() => {
                      setModuleRules((prev) => {
                        const next = { ...prev };
                        moduleCatalog.forEach((m) => {
                          next[m.key] = {
                            ...(next[m.key] || {}),
                            templateName: m.defaultTemplateName || "sales_invoice_bill_truebill",
                            headerType: "image",
                            language: "en",
                          };
                        });
                        return next;
                      });
                      toast.success("Applied real per-module WhatsApp template names. Click Save Module Settings.");
                    }}
                  >
                    Use Real Module Templates
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="small"
                    onClick={() => {
                      setModuleRules((prev) => {
                        const next = { ...prev };
                        moduleCatalog.forEach((m) => {
                          next[m.key] = {
                            ...(next[m.key] || {}),
                            templateName: "sales_invoice_bill_truebill",
                            headerType: "image",
                            language: "en",
                          };
                        });
                        return next;
                      });
                      toast.success("Applied Sales Invoice visual template to all modules. Click Save Module Settings.");
                    }}
                  >
                    Use Sales Invoice Format for All
                  </Button>
                </div>
              </div>

              <div className="msg-table-wrap">
                <table className="msg-table">
                  <thead>
                    <tr>
                      <th>Module</th>
                      <th>Enabled</th>
                      <th>Auto-Send</th>
                      <th>Header Style</th>
                      <th>Meta Template Name</th>
                      <th>Lang</th>
                    </tr>
                  </thead>
                  <tbody>
                    {moduleCatalog
                      .filter((m) => moduleFilter === "ALL" || m.category === moduleFilter)
                      .map((m) => {
                        const r = moduleRules[m.key] || {
                          enabled: m.defaultEnabled,
                          autoSend: m.defaultAutoSend,
                          templateName: m.defaultTemplateName || "sales_invoice_bill_truebill",
                          headerType: "image",
                          language: "en",
                        };
                        const updateRule = (patch) =>
                          setModuleRules((prev) => ({
                            ...prev,
                            [m.key]: { ...r, ...patch },
                          }));
                        return (
                          <tr key={m.key} style={{ opacity: whatsappEnabled && r.enabled ? 1 : 0.6 }}>
                            <td>
                              <strong>{m.label}</strong>
                              <div style={{ fontSize: 11, color: "#64748b" }}>{m.category}</div>
                            </td>
                            <td>
                              <input
                                type="checkbox"
                                checked={Boolean(r.enabled)}
                                disabled={!whatsappEnabled}
                                onChange={(e) =>
                                  updateRule({
                                    enabled: e.target.checked,
                                    autoSend: e.target.checked ? r.autoSend : false,
                                  })
                                }
                              />
                            </td>
                            <td>
                              <input
                                type="checkbox"
                                checked={Boolean(r.autoSend)}
                                disabled={!whatsappEnabled || !r.enabled || m.key === "eway"}
                                title={
                                  m.key === "paymentReminder"
                                    ? "Auto-send overdue reminders"
                                    : "Automatically send on WhatsApp when created / posted"
                                }
                                onChange={(e) => updateRule({ autoSend: e.target.checked })}
                              />
                            </td>
                            <td>
                              <select
                                className="form-input"
                                style={{ minWidth: 145, padding: "6px 8px", fontSize: 12.5 }}
                                value={r.headerType || "image"}
                                disabled={!whatsappEnabled || !r.enabled}
                                onChange={(e) => updateRule({ headerType: e.target.value })}
                              >
                                <option value="image">Visual Bill Image</option>
                                <option value="document">PDF Document</option>
                                <option value="none">Text Only</option>
                              </select>
                            </td>
                            <td>
                              <input
                                type="text"
                                className="form-input"
                                style={{ minWidth: 200, padding: "6px 8px", fontSize: 12.5 }}
                                value={r.templateName || m.defaultTemplateName || "sales_invoice_bill_truebill"}
                                disabled={!whatsappEnabled || !r.enabled}
                                onChange={(e) => updateRule({ templateName: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                className="form-input"
                                style={{ width: 62, padding: "6px 8px", fontSize: 12.5 }}
                                value={r.language || "en"}
                                disabled={!whatsappEnabled || !r.enabled}
                                onChange={(e) => updateRule({ language: e.target.value })}
                              />
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>

              <div className="settings-card-footer">
                <div className="settings-info">
                  <BadgeCheck size={16} />
                  <span>
                    {hasChanges ? "Click Save Settings to apply module changes." : "All module settings saved."}
                  </span>
                </div>
                <Button type="submit" variant="primary" disabled={!hasChanges || saving}>
                  <Save size={16} />
                  {saving ? "Saving..." : "Save Module Settings"}
                </Button>
              </div>
            </div>
          )}
        </form>

        {/* ---------------- Usage ---------------- */}
        <div className="settings-card">
          <div className="settings-card-header msg-usage-head">
            <div className="settings-card-icon">
              <TrendingUp size={18} />
            </div>
            <div className="msg-grow">
              <h2>Usage &amp; Cost</h2>
              <p>
                {isBusiness
                  ? "Messages sent and money spent on your Business API"
                  : "Messages sent. Switch to Business API to track spend."}
              </p>
            </div>

            <div className="msg-chips" role="tablist" aria-label="Period">
              {PERIODS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  role="tab"
                  aria-selected={period === p.key}
                  className={period === p.key ? "active" : ""}
                  onClick={() => {
                    setPeriod(p.key);
                    setVisible(25);
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="msg-stats">
            <div className="msg-stat">
              <span className="msg-stat-icon msg-blue">
                <Send size={18} />
              </span>
              <div>
                <small>Total sent</small>
                <strong>{stats.total}</strong>
              </div>
            </div>

            <div className="msg-stat">
              <span className="msg-stat-icon msg-green">
                <MessageCircle size={18} />
              </span>
              <div>
                <small>WhatsApp</small>
                <strong>{stats.whatsapp}</strong>
              </div>
            </div>

            <div className="msg-stat">
              <span className="msg-stat-icon msg-red">
                <Mail size={18} />
              </span>
              <div>
                <small>Gmail</small>
                <strong>{stats.email}</strong>
              </div>
            </div>

            <div className="msg-stat">
              <span className="msg-stat-icon msg-amber">
                <AlertTriangle size={18} />
              </span>
              <div>
                <small>Failed</small>
                <strong>{stats.failed}</strong>
              </div>
            </div>

            {(showCostCols || true) && (
              <>
                <div className="msg-stat msg-stat-spend">
                  <span className="msg-stat-icon msg-purple">
                    <IndianRupee size={18} />
                  </span>
                  <div>
                    <small>Total spend</small>
                    <strong>{formatInr(stats.spend)}</strong>
                  </div>
                </div>

                <div className="msg-stat">
                  <span className="msg-stat-icon msg-grey">
                    <IndianRupee size={18} />
                  </span>
                  <div>
                    <small>Avg cost / message</small>
                    <strong>{formatInr(stats.average)}</strong>
                  </div>
                </div>

                <div className="msg-stat">
                  <span className="msg-stat-icon msg-green">
                    <BadgeCheck size={18} />
                  </span>
                  <div>
                    <small>Via Business API</small>
                    <strong>{stats.businessCount}</strong>
                  </div>
                </div>

                <div className="msg-stat">
                  <span className="msg-stat-icon msg-grey">
                    <Hand size={18} />
                  </span>
                  <div>
                    <small>Sent manually</small>
                    <strong>{stats.manualCount}</strong>
                  </div>
                </div>
              </>
            )}
          </div>

          {messagingBilling && (
            <div
              style={{
                marginTop: 14,
                padding: "12px 16px",
                borderRadius: 10,
                background: messagingBilling.unbilledCompletedPaise > 0 ? "#eff6ff" : "#f8fafc",
                border: `1px solid ${messagingBilling.unbilledCompletedPaise > 0 ? "#bfdbfe" : "#e2e8f0"}`,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
              }}
            >
              <div style={{ fontSize: 13.5, color: "#1e293b" }}>
                <strong>Monthly Billing Collection:</strong>{" "}
                Completed month(s) due:{" "}
                <strong style={{ color: "#1d4ed8" }}>
                  {formatInr(messagingBilling.unbilledCompletedPaise)}
                </strong>{" "}
                · Current month ({messagingBilling.currentMonthLabel}) accruing:{" "}
                <strong>{formatInr(messagingBilling.currentMonthPaise)}</strong>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="small"
                onClick={() => navigate("/billing/renew")}
              >
                <IndianRupee size={14} />
                View in Billing
              </Button>
            </div>
          )}

          <h3 className="msg-subtitle">Breakdown</h3>

          {stats.rows.length ? (
            <div className="msg-table-wrap">
              <table className="msg-table">
                <thead>
                  <tr>
                    <th>Channel</th>
                    <th>Type</th>
                    <th className="msg-num">Count</th>
                    {showCostCols && <th className="msg-num">Cost</th>}
                  </tr>
                </thead>
                <tbody>
                  {stats.rows.map((row) => (
                    <tr key={`${row.channel}-${row.kind}`}>
                      <td>{CHANNEL_LABELS[row.channel] || row.channel}</td>
                      <td>{KIND_LABELS[row.kind] || row.kind}</td>
                      <td className="msg-num">{row.count}</td>
                      {showCostCols && (
                        <td className="msg-num">{formatInr(row.cost)}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="msg-empty">No messages in this period yet.</p>
          )}
        </div>

        {/* ---------------- Log ---------------- */}
        <div className="settings-card">
          <div className="settings-card-header msg-usage-head">
            <div className="settings-card-icon">
              <Send size={18} />
            </div>
            <div className="msg-grow">
              <h2>Sent Messages</h2>
              <p>All Business API &amp; recorded Share messages synced from server</p>
            </div>

            <div className="msg-log-actions">
              <Button type="button" variant="secondary" onClick={exportCsv}>
                <Download size={16} />
                Export
              </Button>
              <Button type="button" variant="secondary" onClick={handleClear} disabled={logsLoading}>
                <RotateCcw size={16} />
                {logsLoading ? "Loading..." : "Refresh"}
              </Button>
            </div>
          </div>

          <div className="msg-search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Search customer, invoice, number..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisible(25);
              }}
            />
          </div>

          {filteredLog.length ? (
            <>
              <div className="msg-table-wrap">
                <table className="msg-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Customer</th>
                      <th>Invoice</th>
                      <th>Channel</th>
                      <th>Type</th>
                      <th>To</th>
                      <th>Mode</th>
                      <th>Status</th>
                      {showCostCols && <th className="msg-num">Cost</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLog.slice(0, visible).map((e) => {
                      const statusLabel =
                        e.status === "read"
                          ? "Read"
                          : e.status === "delivered"
                            ? "Delivered"
                            : e.status === "sent"
                              ? "Sent"
                              : e.status === "queued"
                                ? "Queued"
                                : "Failed";
                      const pillClass = e.status === "failed" ? "failed" : "sent";
                      return (
                        <tr key={e.id}>
                          <td>{fmtDateTime(e.at)}</td>
                          <td>
                            <strong>{e.customerName || "N/A"}</strong>
                            <small>{e.customerCode}</small>
                          </td>
                          <td>{e.invoiceNumber || "N/A"}</td>
                          <td>{CHANNEL_LABELS[e.channel] || e.channel}</td>
                          <td>{KIND_LABELS[e.kind] || e.kind}</td>
                          <td>{e.to}</td>
                          <td>
                            {e.mode === "business" ? "Business API" : "Manual"}
                          </td>
                          <td>
                            <span className={`msg-pill msg-pill-${pillClass}`}>
                              {statusLabel}
                            </span>
                          </td>
                          {showCostCols && (
                            <td className="msg-num">
                              {formatInr(e.costPaise)}
                              {e.billed && (
                                <small style={{ display: "block", color: "#16a34a" }}>
                                  Billed
                                </small>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {visible < filteredLog.length && (
                <div className="msg-more">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setVisible((v) => v + 25)}
                  >
                    Show more ({filteredLog.length - visible} left)
                  </Button>
                </div>
              )}
            </>
          ) : (
            <p className="msg-empty">No messages found.</p>
          )}

          <p className="msg-muted msg-foot-note">
            Messages and per-message costs are synced from the server. After each completed month, pending Business API message costs are collected and added to Billing.
          </p>
        </div>
      </div>
    </div>
  );
}

export default MessagingSettings;