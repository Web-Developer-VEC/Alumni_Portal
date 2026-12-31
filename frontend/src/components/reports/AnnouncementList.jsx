import { confirmAction } from "../common/PortalConfirm";
import { useEffect, useState } from "react";
import {
  Megaphone,
  Calendar,
  ExternalLink,
  Pencil,
  Trash2,
  BellRing,
  Users,
  Sparkles,
} from "lucide-react";
import { toast } from "react-toastify";
import api from "../../api/api";
import styles from "./UserReports.module.css";

export default function AnnouncementList({ refreshKey }) {
  const [posts, setPosts] = useState([]);
  const [edit, setEdit] = useState(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    api
      .get("/hod/content/posts", { params: { announcementsOnly: true, limit: 50 } })
      .then((r) => {
        if (active) setPosts(r.data.posts || []);
      })
      .catch(() => {
        if (active) toast.error("Could not load announcements");
      });
    return () => {
      active = false;
    };
  }, [refreshKey, revision]);

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/hod/content/announcements/${edit._id}`, edit);
      setEdit(null);
      setRevision((v) => v + 1);
      toast.success("Announcement updated");
    } catch {
      toast.error("Could not update announcement");
    }
  };

  const remove = async (id) => {
    if (!(await confirmAction("Delete this announcement?"))) return;
    try {
      await api.delete(`/hod/content/posts/${id}`);
      setRevision((v) => v + 1);
      toast.success("Announcement deleted");
    } catch {
      toast.error("Could not delete announcement");
    }
  };

  return (
    <section className={styles.panel}>
      <div className={styles.heading}>
        <h2 style={{ display: "inline-flex", alignItems: "center", gap: 9 }}>
          <span className={styles.annoHeaderIcon}>
            <Megaphone size={17} />
          </span>
          <span>Published announcements</span>
        </h2>
        <span className={styles.tag}>
          <Sparkles size={11} style={{ marginRight: 4 }} />
          {posts.length} live
        </span>
      </div>

      {!posts.length && (
        <div className={styles.annoEmpty}>
          <BellRing size={24} color="#800000" />
          <p className={styles.muted} style={{ margin: 0 }}>
            No announcements published yet. Use the form on the left to broadcast one.
          </p>
        </div>
      )}

      <div className={styles.queue}>
        {posts.map((p) => (
          <article className={styles.annoCard} key={p._id}>
            {edit?._id === p._id ? (
              <form className={styles.form} onSubmit={save} style={{ padding: 14 }}>
                <label>
                  Title
                  <input
                    required
                    value={edit.title}
                    onChange={(e) => setEdit({ ...edit, title: e.target.value })}
                  />
                </label>
                <label>
                  Message
                  <textarea
                    required
                    rows={4}
                    value={edit.content}
                    onChange={(e) => setEdit({ ...edit, content: e.target.value })}
                  />
                </label>
                <label>
                  Link
                  <input
                    type="url"
                    placeholder="https://..."
                    value={edit.link || ""}
                    onChange={(e) => setEdit({ ...edit, link: e.target.value })}
                  />
                </label>
                <div className={styles.actions}>
                  <button
                    type="button"
                    className={styles.secondary}
                    onClick={() => setEdit(null)}
                  >
                    Cancel
                  </button>
                  <button className={styles.primary}>Save changes</button>
                </div>
              </form>
            ) : (
              <>
                <div className={styles.annoCardHead}>
                  <div className={styles.annoHeadLeft}>
                    <div className={styles.annoBadgeIcon}>
                      <BellRing size={17} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <h3 className={styles.annoTitle}>
                        {p.title || "Official Announcement"}
                      </h3>
                      <div className={styles.annoMetaRow}>
                        <span className={styles.annoMetaChip}>
                          <Calendar size={11} />
                          {p.createdAt
                            ? new Date(p.createdAt).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })
                            : "Recent"}
                        </span>
                        <span className={styles.annoMetaChip}>
                          <Users size={11} />
                          All Students &amp; Alumni
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className={styles.annoBody}>{p.content}</div>

                <div className={styles.annoFooter}>
                  <div>
                    {p.link && (
                      <a
                        href={p.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.annoLinkBtn}
                      >
                        <ExternalLink size={13} />
                        <span>Open Link</span>
                      </a>
                    )}
                  </div>
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={styles.secondary}
                      onClick={() => setEdit(p)}
                    >
                      <Pencil size={13} /> Edit
                    </button>
                    <button
                      type="button"
                      className={styles.danger}
                      onClick={() => remove(p._id)}
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              </>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
