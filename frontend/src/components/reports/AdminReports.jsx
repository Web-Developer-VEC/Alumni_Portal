import { confirmAction } from "../common/PortalConfirm";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, Flag, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import api from "../../api/api";
import { AdminUserReports } from "./AdminUserReports";
import styles from "./UserReports.module.css";
import { ListRowsSkeleton } from "../common/Skeleton";

function PostReports({ onViewPost }) {
  const navigate = useNavigate();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    api.get("/hod/content/posts", { params: { reportedOnly: true, limit: 50 } })
      .then(r => { if (active) setPosts(r.data.posts || []); })
      .catch(() => toast.error("Could not load post reports"))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision]);
  const act = async (id, remove) => {
    if (!await confirmAction(remove ? "Remove this post?" : "Dismiss all reports on this post?")) return;
    try {
      if (remove) await api.delete(`/hod/content/posts/${id}`);
      else await api.patch(`/hod/content/posts/${id}/dismiss-reports`);
      setLoading(true); setRevision(v => v + 1); toast.success("Reports updated");
    } catch { toast.error("Could not update report"); }
  };
  return <section className={styles.panel}><div className={styles.heading}><h2>Post reports</h2></div>
    {loading ? <ListRowsSkeleton count={4} /> : !posts.length ? <p className={styles.muted}>No reported posts.</p> :
      <div className={styles.queue}>{posts.map(p => (
        <article className={styles.reportCard} key={p._id}>
          <div className={styles.reportCardTop}>
            <div>
              <div className={styles.reportTitleRow}>
                <strong>{p.title || p.role || "Community Post"}</strong>
                {p.type && <span className={styles.tag}>{p.type}</span>}
                {p.company && <span className={styles.tag}>{p.company}</span>}
              </div>
              <div className={styles.reportMeta}>
                By <b>{p.author?.displayName || p.author?.name || "Member"}</b> ({p.author?.email || "—"}) · {p.createdAt ? new Date(p.createdAt).toLocaleDateString("en-IN") : ""} · {p.likesCount ?? 0} likes · {p.comments?.length ?? 0} comments
              </div>
            </div>
            <span className={styles.tagDanger}><Flag size={11} style={{ marginRight: 4 }} />{p.reportCount || (p.reports || []).length} report(s)</span>
          </div>

          {p.content && (
            <p className={styles.reportDesc}>
              {String(p.content).replace(/<[^>]+>/g, " ").trim().slice(0, 220)}
              {String(p.content).replace(/<[^>]+>/g, " ").trim().length > 220 ? "…" : ""}
            </p>
          )}

          <div className={styles.reportReasonsList}>
            {(p.reports || []).map((r, i) => (
              <div key={i} className={styles.reportReasonRow}>
                <b>{r.reason}</b>{r.note ? ` — ${r.note}` : ""} · <span>{r.user?.displayName || r.user?.name || "Member"}</span>
              </div>
            ))}
          </div>

          <div className={styles.actions}>
            {onViewPost && (
              <button type="button" className={styles.secondary} onClick={() => onViewPost(p)}>
                <Eye size={13} /> View Post Details
              </button>
            )}
            {p.author?._id && (
              <button type="button" className={styles.secondary} onClick={() => navigate(`/admin/profile/${p.author._id}`)}>
                <Eye size={13} /> View Author
              </button>
            )}
            <button type="button" className={styles.secondary} onClick={() => act(p._id, false)}>Dismiss reports</button>
            <button type="button" className={styles.danger} onClick={() => act(p._id, true)}><Trash2 size={13} /> Remove post</button>
          </div>
        </article>
      ))}</div>}
  </section>;
}

export default function AdminReports({ onViewPost }) {
  const [tab, setTab] = useState("All");
  return <><div className={styles.actions} style={{justifyContent:"flex-start"}}>
    {["All","Users","Posts"].map(t => <button key={t} className={tab === t ? styles.primary : styles.secondary} onClick={() => setTab(t)}>{t}</button>)}
  </div>
    {(tab === "All" || tab === "Users") && <AdminUserReports />}
    {(tab === "All" || tab === "Posts") && <PostReports onViewPost={onViewPost} />}
  </>;
}
