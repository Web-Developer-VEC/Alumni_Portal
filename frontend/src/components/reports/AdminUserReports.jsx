import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, ShieldAlert, UserCheck } from "lucide-react";
import { toast } from "react-toastify";
import { ReportDialog } from "./ReportUserButton";
import { getUserReports, reviewUserReport, getUserReportAnalytics } from "../../api/userReports";
import styles from "./UserReports.module.css";
import CustomSelect from "../common/CustomSelect";
import { ListRowsSkeleton } from "../common/Skeleton";
import AnalyticsVisuals from "./AnalyticsVisuals";

const nameOf = user => user?.displayName || user?.name || user?.email || "Deleted account";
const fmt = n => Number(n || 0).toLocaleString("en-IN");

export function AdminUserReports() {
  const navigate = useNavigate();
  const [status, setStatus] = useState("PENDING");
  const [page, setPage] = useState(1);
  const [reports, setReports] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [decision, setDecision] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let current = true;
    getUserReports({ status, page, limit: 25 })
      .then(data => { if (current) { setReports(data.reports || []); setTotal(data.total || 0); } })
      .catch(err => { if (current) toast.error(err.response?.data?.message || "Could not load reports"); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [status, page, revision]);
  const changePage = next => { setLoading(true); setPage(next); };
  const choose = (report, action) => { setMessage(""); setDecision({ report, action }); };
  const save = async e => {
    e.preventDefault();
    if (!decision || (decision.action === "WARNED" && !message.trim())) return;
    setBusy(true);
    try {
      const result = await reviewUserReport(decision.report._id, { action: decision.action, message });
      if (result.emailStatus === "FAILED" || result.notificationStatus === "FAILED") {
        toast.warning("Decision saved. A warning delivery failed; check the report history.");
      } else toast.success("Decision saved");
      setDecision(null); setMessage(""); setLoading(true); setRevision(r => r + 1);
    } catch (err) { toast.error(err.response?.data?.message || "Could not save decision"); }
    finally { setBusy(false); }
  };
  return <section className={styles.panel}>
    <div className={styles.heading}><h2>User report queue</h2>
      <CustomSelect style={{ width: "auto", minWidth: 140 }} aria-label="Report status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); setLoading(true); }}>
        {["PENDING", "ALL", "DISMISSED", "WARNED", "SUSPENDED", "RESTORED"].map(s => <option key={s} value={s}>{s}</option>)}
      </CustomSelect>
    </div>
    <p className={styles.muted}>Reporter identities are visible to administrators only.</p>
    {loading ? <ListRowsSkeleton count={4} /> : reports.length === 0 ? <p className={styles.muted}>No reports in this view.</p> :
      <div className={styles.queue}>{reports.map(r => (
        <article className={styles.reportCard} key={r._id}>
          <div className={styles.reportCardTop}>
            <div>
              <div className={styles.reportTitleRow}>
                <strong>{nameOf(r.target)}</strong>
                {r.target?.role && <span className={styles.tag}>{r.target.role}</span>}
                <span className={`${styles.tag} ${r.status === "PENDING" ? styles.tagWarn : ""}`}>{r.status}</span>
                {r.target?.isActive === false && <span className={styles.tagDanger}>Suspended</span>}
              </div>
              <div className={styles.reportMeta}>
                {r.target?.email || "No email"} · Reported by <b>{nameOf(r.reporter)}</b> ({r.reporter?.email || "—"}) · {new Date(r.createdAt).toLocaleDateString("en-IN")}
              </div>
            </div>
            <span className={styles.tagDanger}><ShieldAlert size={11} style={{ marginRight: 4 }} />{r.reason}</span>
          </div>

          <p className={styles.reportDesc}>{r.description}</p>

          {r.reviews?.map((v, i) => (
            <p key={i} className={styles.muted} style={{ margin: 0 }}>
              <UserCheck size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />
              {v.action} · {new Date(v.at).toLocaleString("en-IN")}{v.message ? ` · ${v.message}` : ""}{v.emailStatus === "FAILED" ? " · Email failed" : ""}{v.notificationStatus === "FAILED" ? " · Notification failed" : ""}
            </p>
          ))}

          <div className={styles.actions}>
            {r.target?._id && (
              <button type="button" className={styles.secondary} onClick={() => navigate(`/admin/profile/${r.target._id}`)}>
                <Eye size={13} /> View User Details
              </button>
            )}
            {r.status === "PENDING" && <>
              <button type="button" className={styles.secondary} onClick={() => choose(r, "DISMISSED")}>Dismiss</button>
              <button type="button" className={styles.secondary} onClick={() => choose(r, "WARNED")}>Warn</button>
              <button type="button" className={styles.danger} onClick={() => choose(r, "SUSPENDED")}>Suspend</button>
            </>}
            {r.status === "SUSPENDED" && <button type="button" className={styles.secondary} onClick={() => choose(r, "RESTORED")}>Restore access</button>}
          </div>
        </article>
      ))}</div>}
    <div className={styles.actions} style={{ marginTop: 12 }}>
      <button className={styles.secondary} disabled={page <= 1 || loading} onClick={() => changePage(page - 1)}>Previous</button>
      <span className={styles.muted}>Page {page} · {fmt(total)} reports</span>
      <button className={styles.secondary} disabled={page * 25 >= total || loading} onClick={() => changePage(page + 1)}>Next</button>
    </div>
    {decision && <ReportDialog title={{ DISMISSED: "Dismiss report", WARNED: "Warn user", SUSPENDED: "Suspend account", RESTORED: "Restore access" }[decision.action]} onClose={() => { if (!busy) setDecision(null); }}>
      <form className={styles.form} onSubmit={save}>
        <p className={styles.muted}>Account · {nameOf(decision.report.target)}</p>
        {decision.action === "WARNED" && <label>Warning message<textarea required maxLength={1000} rows={4} value={message} onChange={e => setMessage(e.target.value)} placeholder="This message will appear in the user's portal notifications."/></label>}
        {decision.action === "SUSPENDED" && <p>Account access will remain suspended until an admin restores it.</p>}
        <div className={styles.actions}><button type="button" className={styles.secondary} disabled={busy} onClick={() => setDecision(null)}>Cancel</button>
          <button className={styles.primary} disabled={busy}>{busy ? "Saving…" : "Confirm"}</button></div>
      </form>
    </ReportDialog>}
  </section>;
}

const groups = [["roles", "Account roles"], ["statuses", "Verification status"], ["departments", "Departments"], ["batches", "Batches"], ["registrations", "Registrations by month (IST)"]];
const emptyFilters = { role: "", status: "", department: "", batch: "", from: "", to: "" };
const csvCell = value => {
  let s = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function UserAnalyticsReport() {
  const [draft, setDraft] = useState(emptyFilters);
  const [filters, setFilters] = useState(emptyFilters);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let current = true;
    getUserReportAnalytics(Object.fromEntries(Object.entries(filters).filter(([,v]) => v)))
      .then(r => { if (current) setData(r.analytics); })
      .catch(err => { if (current) toast.error(err.response?.data?.message || "Could not load user analytics"); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [filters]);
  const change = (key, value) => setDraft(d => ({ ...d, [key]: value }));
  const apply = next => { setLoading(true); setData(null); setFilters(next); };
  const exportReport = type => {
    if (!data) return;
    if (type === "csv") {
      const rows = [["Category", "Label", "Count"], ...groups.flatMap(([key, title]) => (data[key] || []).map(r => [title, r.label, r.total]))];
      const url = URL.createObjectURL(new Blob([rows.map(r => r.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a"); a.href = url; a.download = "user-analytics.csv"; a.click(); URL.revokeObjectURL(url);
    } else {
      const win = window.open("", "_blank", "width=850,height=700");
      if (!win) { toast.error("Allow popups to print the PDF report"); return; }
      const sections = groups.map(([key, title]) => `<h2>${escapeHtml(title)}</h2><table>${(data[key] || []).map(r => `<tr><td>${escapeHtml(r.label)}</td><td>${escapeHtml(r.total)}</td></tr>`).join("")}</table>`).join("");
      win.document.write(`<!doctype html><html><head><title>User analytics</title><style>body{font:14px Arial;color:#30231e;padding:24px}h1,h2{color:#800000}h2{font-size:16px}table{border-collapse:collapse;width:100%}td{border:1px solid #ddd;padding:6px}</style></head><body><h1>VEC Connect · User analytics</h1><p>${escapeHtml(Object.entries(filters).filter(([,v]) => v).map(([k,v]) => k + ": " + v).join(" · ") || "All accounts")}</p>${sections}</body></html>`);
      win.document.close(); win.focus(); setTimeout(() => win.print(), 250);
    }
  };
  const total = key => data?.roles?.find(r => r.label === key)?.total || 0;
  return <section className={styles.panel}>
    <div className={styles.heading}><h2>Core user analytics</h2>
      <div className={styles.actions}><button className={styles.secondary} disabled={!data} onClick={() => exportReport("csv")}>Export CSV</button>
        <button className={styles.primary} disabled={!data} onClick={() => exportReport("pdf")}>Print / save PDF</button></div>
    </div>
    <form className={styles.filters} onSubmit={e => { e.preventDefault(); apply({ ...draft }); }}>
      <label>Role<CustomSelect value={draft.role} onChange={e => change("role", e.target.value)} aria-label="Role filter"><option value="">All</option><option>STUDENT</option><option>ALUMNI</option></CustomSelect></label>
      <label>Verification<CustomSelect value={draft.status} onChange={e => change("status", e.target.value)} aria-label="Verification filter"><option value="">All</option><option>PENDING</option><option>APPROVED</option><option>REJECTED</option></CustomSelect></label>
      <label>Department<input value={draft.department} onChange={e => change("department", e.target.value)} placeholder="All"/></label>
      <label>Batch<input value={draft.batch} onChange={e => change("batch", e.target.value)} placeholder="All"/></label>
      <label>Registered from<input type="date" value={draft.from} onChange={e => change("from", e.target.value)}/></label>
      <label>Through<input type="date" min={draft.from || undefined} value={draft.to} onChange={e => change("to", e.target.value)}/></label>
      <button className={styles.primary}>Apply</button>
      <button type="button" className={styles.secondary} onClick={() => { setDraft({ ...emptyFilters }); apply({ ...emptyFilters }); }}>Reset</button>
    </form>
    {loading ? <ListRowsSkeleton count={4} /> : data && <>
      <AnalyticsVisuals data={data}/>
      <div className={styles.stats}>{[["Students", total("STUDENT")], ["Alumni", total("ALUMNI")], ["Total accounts", total("STUDENT") + total("ALUMNI")]].map(([label, n]) =>
        <div className={styles.stat} key={label}><strong>{fmt(n)}</strong>{label}</div>)}</div>
      <div className={styles.groups}>{groups.map(([key, title]) => <div className={styles.group} key={key}><h3>{title}</h3>
        {(data[key] || []).length ? data[key].map(r => <div className={styles.row} key={r.label}><span>{r.label}</span><strong>{fmt(r.total)}</strong></div>) : <p className={styles.muted}>No data</p>}
      </div>)}</div>
    </>}
  </section>;
}
