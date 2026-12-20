import { useState } from "react";
import { Pencil, Eye, Trash2, Check, X } from "lucide-react";
import { toast } from "react-toastify";
import api from "../../api/api";
import { ReportDialog } from "./ReportUserButton";
import styles from "./AdminPostCard.module.css";
import { JobCard, mapPostToJob } from "../../pages/posts/PostDetails";

const fields = [["title","Title"],["content","Description"],["role","Role"],["company","Company"],["location","Location"],["eligibility","Eligibility"],["package","Package"],["applyLink","Application link"]];
export default function AdminPostCard({ post: p, pending, onAction, onView, onSaved }) {
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const save = async e => {
    e.preventDefault(); setBusy(true);
    try {
      await api.patch(pending ? `/hod/posts/pending/${p._id}` : `/posts/${p._id}`, form);
      setForm(null); onSaved(); toast.success("Post updated");
    } catch (err) { toast.error(err.response?.data?.message || "Could not update post"); }
    finally { setBusy(false); }
  };
  return (
    <div className={styles.card}>
      <div inert={pending ? true : undefined}>
        <JobCard job={mapPostToJob(p)} conversations={[]} showToast={message => toast.info(message)} />
      </div>

      <div className={styles.adminBar}>
        <div className={styles.adminMeta}>
          <span className={styles.status}>{pending ? "Pending approval" : "Published"}</span>
          {p.reportCount > 0 && <span className={styles.flag}>{p.reportCount} reports</span>}
        </div>

        <footer>
          <button type="button" onClick={onView}><Eye size={15} /> View</button>
          <button type="button" onClick={() => setForm(Object.fromEntries(fields.map(([k]) => [k, p[k] || ""])))}><Pencil size={15} /> Edit</button>
          {pending ? (
            <>
              <button type="button" className={styles.approve} onClick={() => onAction("approve", p._id)}><Check size={15} /> Approve</button>
              <button type="button" className={styles.danger} onClick={() => onAction("reject", p._id)}><X size={15} /> Reject</button>
            </>
          ) : (
            <>
              {p.reportCount > 0 && <button type="button" onClick={() => onAction("dismiss", p._id)}>Dismiss reports</button>}
              <button type="button" className={styles.danger} onClick={() => onAction("remove", p._id)}><Trash2 size={15} /> Remove</button>
            </>
          )}
        </footer>

        {p.reportCount > 0 && (
          <details className={styles.detailsBox}>
            <summary>Report details ({p.reportCount})</summary>
            {(p.reports || []).map((r, i) => (
              <p key={i}><b>{r.reason}</b>{r.note ? ` · ${r.note}` : ""}</p>
            ))}
          </details>
        )}

        {!!p.comments?.length && (
          <details className={styles.detailsBox}>
            <summary>Comments ({p.comments.length})</summary>
            {p.comments.map(c => (
              <p key={c._id}>
                <span><b>{c.user?.displayName || c.user?.name || "User"}:</b> {c.text}</span>
                {!pending && <button type="button" className={styles.danger} onClick={() => onAction("comment", p._id, c._id)}>Delete</button>}
              </p>
            ))}
          </details>
        )}
      </div>

      {form && <ReportDialog title="Edit post" onClose={() => { if (!busy) setForm(null); }}>
        <form className={styles.form} onSubmit={save}>{fields.map(([key, label]) => <label key={key}>{label}
          {key === "content" ? <textarea required rows={5} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} /> :
            <input required={key === "title"} type={key === "applyLink" ? "url" : "text"} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} />}
        </label>)}<footer><button type="button" onClick={() => setForm(null)} disabled={busy}>Cancel</button>
          <button disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></footer></form>
      </ReportDialog>}
    </div>
  );
}
