import { confirmAction } from "../../components/common/PortalConfirm";
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  LayoutDashboard,
  Users,
  FileText,
  Calendar,
  BarChart3,
  Plus,
  Download,
  FileSpreadsheet,
  Bell,
  Trash2,
  CheckCircle2,
  XCircle,
  KeyRound,
  Megaphone,
  ShieldAlert,
  Pencil,
  Eye,
  Briefcase,
  GraduationCap,
  UserCheck,
  Clock,
  Activity,
  RefreshCw,
  Building2,
  ArrowUpRight,
} from "lucide-react";

import styles from "./AdminDashboard.module.css";
import CustomSelect from "../../components/common/CustomSelect";
import { UserAnalyticsReport } from "../../components/reports/AdminUserReports";
import AdminReports from "../../components/reports/AdminReports";
import UserImport from "../../components/reports/UserImport";
import AnnouncementList from "../../components/reports/AnnouncementList";
import AcademicFields from "../../components/reports/AcademicFields";
import AdminPostCard from "../../components/reports/AdminPostCard";
import {
  getAdminOverview,
  getAdminAnalytics,
  getAdminUsers,
  createAdminUser,
  updateAdminUser,
  updateAdminUserStatus,
  resetAdminUserAccess,
  getAdminContentPosts,
  deleteAdminPost,
  deleteAdminComment,
  dismissAdminPostReports,
  publishAdminAnnouncement,
  getPendingPostsAdmin,
  approvePostAdmin,
  rejectPostAdmin,
  getEventRegistrationsAdmin,
  toggleEventAttendanceAdmin,
  sendEventNotificationAdmin,
  getEventReportAdmin,
} from "../../api/adminDashboard";
import { getAllEvents } from "../../api/event";

const downloadCsvFile = (filename, headers, rows) => {
  const escape = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const csv = [
    headers.map(escape).join(","),
    ...rows.map((r) => r.map(escape).join(",")),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

const printReportPdf = (title, sectionsHtml) => {
  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) {
    toast.error("Please allow popups to export PDF.");
    return;
  }
  win.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>${title}</title>
        <style>
          body { font-family: Arial, sans-serif; color: #2a1a1a; padding: 28px; }
          h1 { color: #800000; margin: 0 0 6px; font-size: 22px; }
          h2 { color: #800000; margin: 20px 0 8px; font-size: 15px; border-bottom: 1px solid #eadfd5; padding-bottom: 4px; }
          p.meta { color: #7d6f6b; font-size: 12px; margin: 0 0 18px; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 14px; }
          th, td { border: 1px solid #eadfd5; padding: 6px 8px; text-align: left; }
          th { background: #fbf3e4; color: #800000; }
        </style>
      </head>
      <body>
        <h1>${title}</h1>
        <p class="meta">Generated on ${new Date().toLocaleString("en-IN")} · VEC Connect Alumni Portal</p>
        ${sectionsHtml}
      </body>
    </html>
  `);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
};

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [dashboardParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => {
    const t = dashboardParams.get("tab");
    return ["overview", "users", "content", "userReports", "announcements", "analytics"].includes(t)
      ? t
      : "overview";
  });

  // 1. Overview
  const [overview, setOverview] = useState(null);
  const [queues, setQueues] = useState({ pendingUsers: [], pendingPosts: [], reportedPosts: [] });

  // 2. Users
  const [users, setUsers] = useState([]);
  const [importOpen, setImportOpen] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("ALL");
  const [userStatusFilter, setUserStatusFilter] = useState("ALL");
  const [userModal, setUserModal] = useState(null); // { mode: 'create' | 'edit', data }

  // 3. Content
  const [contentMode, setContentMode] = useState(() => {
    const m = dashboardParams.get("mode");
    return ["published", "pending", "reported"].includes(m) ? m : "published";
  }); // published | pending | reported

  useEffect(() => {
    const t = dashboardParams.get("tab");
    const m = dashboardParams.get("mode");
    if (t && ["overview", "users", "content", "userReports", "announcements", "analytics"].includes(t)) {
      setActiveTab(t);
    }
    if (m && ["published", "pending", "reported"].includes(m)) {
      setContentMode(m);
    }
  }, [dashboardParams]);
  const [contentSearch, setContentSearch] = useState("");
  const [posts, setPosts] = useState([]);
  const [pendingPosts, setPendingPosts] = useState([]);
  const [postModal, setPostModal] = useState(null);
  const [announcementRevision, setAnnouncementRevision] = useState(0);
  const [announcementForm, setAnnouncementForm] = useState({ title: "", content: "", link: "" });
  const [publishingAnnouncement, setPublishingAnnouncement] = useState(false);

  // 4. Events
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState("");
  const [registrations, setRegistrations] = useState([]);
  const [regSummary, setRegSummary] = useState({ totalRegistered: 0, attendedCount: 0, attendanceRate: 0 });
  const [eventNotifyMsg, setEventNotifyMsg] = useState("");

  // 5. Analytics
  const [analytics, setAnalytics] = useState(null);

  const loadOverview = useCallback(async () => {
    try {
      const res = await getAdminOverview();
      if (res?.overview) setOverview(res.overview);
      if (res?.queues) setQueues(res.queues);
    } catch {
      toast.error("Failed to load overview stats");
    }
  }, []);

  const loadUsers = useCallback(async () => {
    try {
      const res = await getAdminUsers({
        search: userSearch || undefined,
        role: userRoleFilter,
        status: userStatusFilter,
        limit: 50,
      });
      setUsers(Array.isArray(res?.users) ? res.users : []);
    } catch {
      toast.error("Failed to load users");
    }
  }, [userSearch, userRoleFilter, userStatusFilter]);

  const loadContent = useCallback(async () => {
    try {
      if (contentMode === "pending") {
        const res = await getPendingPostsAdmin("PENDING");
        setPendingPosts(Array.isArray(res?.posts) ? res.posts : Array.isArray(res?.data) ? res.data : []);
      } else {
        const res = await getAdminContentPosts({
          search: contentSearch || undefined,
          postsOnly: "true",
          reportedOnly: contentMode === "reported" ? "true" : undefined,
        });
        setPosts(Array.isArray(res?.posts) ? res.posts : []);
      }
    } catch {
      toast.error("Failed to load content");
    }
  }, [contentMode, contentSearch]);

  const loadEvents = useCallback(async () => {
    try {
      const res = await getAllEvents();
      const list = Array.isArray(res?.events) ? res.events : Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setEvents(list);
      if (list.length > 0 && !selectedEventId) {
        setSelectedEventId(list[0]._id || list[0].id);
      }
    } catch {
      toast.error("Failed to load events");
    }
  }, [selectedEventId]);

  const loadRegistrations = useCallback(async (evId) => {
    if (!evId) return;
    try {
      const res = await getEventRegistrationsAdmin(evId);
      setRegistrations(Array.isArray(res?.registrations) ? res.registrations : []);
      if (res?.summary) setRegSummary(res.summary);
    } catch {
      setRegistrations([]);
    }
  }, []);

  const loadAnalytics = useCallback(async () => {
    try {
      const res = await getAdminAnalytics();
      if (res?.analytics) setAnalytics(res.analytics);
    } catch {
      toast.error("Failed to load analytics");
    }
  }, []);

  useEffect(() => {
    if (!postModal && !userModal) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        if (postModal) setPostModal(null);
        if (userModal) setUserModal(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [postModal, userModal]);

  useEffect(() => {
    loadOverview();
    loadAnalytics();
    loadEvents();
    loadContent();
  }, [loadOverview, loadAnalytics, loadEvents, loadContent]);

  useEffect(() => {
    if (activeTab === "users") loadUsers();
    if (activeTab === "content") loadContent();
    if (activeTab === "events") loadEvents();
    if (activeTab === "analytics") loadAnalytics();
  }, [activeTab, loadUsers, loadContent, loadEvents, loadAnalytics]);

  useEffect(() => {
    if (activeTab === "events" && selectedEventId) {
      loadRegistrations(selectedEventId);
    }
  }, [activeTab, selectedEventId, loadRegistrations]);

  const handleSaveUserModal = async (e) => {
    e.preventDefault();
    if (!userModal) return;
    try {
      if (userModal.mode === "create") {
        await createAdminUser(userModal.data);
        toast.success("Account created");
      } else {
        await updateAdminUser(userModal.data.id, userModal.data);
        toast.success("Account updated");
      }
      setUserModal(null);
      loadUsers();
      loadOverview();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save user");
    }
  };

  const handleToggleActive = async (u) => {
    try {
      await updateAdminUserStatus(u.id, { isActive: !u.isActive });
      toast.success(u.isActive ? "Account deactivated" : "Account activated");
      loadUsers();
      loadOverview();
    } catch {
      toast.error("Failed to update status");
    }
  };

  const handleVerifyAlumni = async (u) => {
    try {
      await updateAdminUserStatus(u.id, { status: "APPROVED" });
      toast.success(`${u.name} verified`);
      loadUsers();
      loadOverview();
    } catch {
      toast.error("Failed to verify user");
    }
  };

  const handleResetAccess = async (u) => {
    try {
      const res = await resetAdminUserAccess(u.id);
      toast.success(`Access reset! Temp password: ${res.tempPassword}`, { autoClose: 8000 });
    } catch {
      toast.error("Failed to reset access");
    }
  };

  const handlePublishAnnouncement = async (e) => {
    e.preventDefault();
    if (!announcementForm.title.trim() || !announcementForm.content.trim()) {
      toast.error("Title and message are required");
      return;
    }
    setPublishingAnnouncement(true);
    try {
      await publishAdminAnnouncement(announcementForm);
      toast.success("Official announcement published!");
      setAnnouncementRevision(n => n + 1);
      setAnnouncementForm({ title: "", content: "", link: "" });
      loadContent();
      loadOverview();
    } catch {
      toast.error("Failed to publish announcement");
    } finally {
      setPublishingAnnouncement(false);
    }
  };

  const handleExportEventReport = async (type) => {
    if (!selectedEventId) return;
    try {
      const res = await getEventReportAdmin(selectedEventId);
      const r = res?.report;
      if (!r) return;
      if (type === "csv") {
        downloadCsvFile(
          `event-report-${r.title.replace(/\s+/g, "-").toLowerCase()}.csv`,
          ["Name", "Email", "Role", "Department", "Batch", "Attended", "Registered At"],
          r.participants.map((p) => [
            p.name,
            p.email,
            p.role,
            p.department,
            p.batch,
            p.attended ? "Yes" : "No",
            p.registeredAt ? new Date(p.registeredAt).toLocaleDateString("en-IN") : "",
          ])
        );
      } else {
        const rowsHtml = r.participants
          .map(
            (p) =>
              `<tr><td>${p.name}</td><td>${p.email}</td><td>${p.role}</td><td>${p.department}</td><td>${p.batch}</td><td>${p.attended ? "Yes" : "No"}</td></tr>`
          )
          .join("");
        printReportPdf(
          `Participation Report — ${r.title}`,
          `<p><strong>Date:</strong> ${new Date(r.date).toLocaleDateString("en-IN")} | <strong>Venue:</strong> ${r.venue} | <strong>Registered:</strong> ${r.totalRegistered} | <strong>Attended:</strong> ${r.totalAttended} (${r.attendanceRate}%)</p>
           <h2>Participants</h2>
           <table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Department</th><th>Batch</th><th>Attended</th></tr></thead><tbody>${rowsHtml || "<tr><td colspan='6'>No registrations</td></tr>"}</tbody></table>`
        );
      }
    } catch {
      toast.error("Failed to export event report");
    }
  };

  const handleExportAnalytics = (type) => {
    if (!analytics) return;
    if (type === "csv") {
      const rows = [
        ...analytics.departmentStats.map((d) => ["Department", d.label, d.total, `${d.verified} verified`]),
        ...analytics.batchStats.map((b) => ["Batch", b.label, b.total, ""]),
        ...analytics.companyStats.map((c) => ["Company", c.label, c.total, ""]),
      ];
      downloadCsvFile("vec-admin-analytics.csv", ["Category", "Label", "Count", "Notes"], rows);
    } else {
      const makeTable = (title, headers, items) =>
        `<h2>${title}</h2><table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${items
          .map((row) => `<tr>${row.map((c) => `<td>${c}</td>`).join("")}</tr>`)
          .join("")}</tbody></table>`;
      const html =
        makeTable("Department-Wise Alumni", ["Department", "Total", "Verified"], analytics.departmentStats.map((d) => [d.label, d.total, d.verified])) +
        makeTable("Batch-Wise Alumni", ["Batch", "Alumni Count"], analytics.batchStats.map((b) => [b.label, b.total])) +
        makeTable("Company-Wise Employment", ["Company", "Alumni"], analytics.companyStats.map((c) => [c.label, c.total])) +
        makeTable("Placement & Referral Summary", ["Metric", "Value"], [
          ["Total Posts", analytics.placementStats.totalPosts],
          ["Job & Internship Posts", analytics.placementStats.jobPosts],
          ["Referral Posts", analytics.placementStats.referralPosts],
          ["Active Mentors Approved", analytics.mentorshipStats.APPROVED],
          ["Pending Mentor Applications", analytics.mentorshipStats.PENDING],
        ]);
      printReportPdf("VEC Connect — Alumni & Placement Analytics Report", html);
    }
  };

  const kpiCards = [
    { label: "Total Students", value: overview?.totalStudents ?? "—", sub: "Registered students", tab: "users", icon: GraduationCap },
    { label: "Total Alumni", value: overview?.totalAlumni ?? "—", sub: "Registered alumni", tab: "users", icon: Users },
    { label: "Verified Alumni", value: overview?.verifiedAlumni ?? "—", sub: "Approved identity", tab: "users", icon: UserCheck },
    { label: "Pending Verification", value: overview?.pendingVerification ?? "—", sub: `${overview?.pendingUsers ?? 0} users · ${overview?.pendingPosts ?? 0} posts`, tab: "users", icon: Clock },
    { label: "Active Users", value: overview?.activeUsers ?? "—", sub: "Enabled accounts", tab: "users", icon: Activity },
    { label: "Total Posts", value: overview?.totalPosts ?? "—", sub: `${overview?.reportedPosts ?? 0} reported`, tab: "content", icon: FileText },
    { label: "Upcoming Events", value: overview?.upcomingEvents ?? "—", sub: `${overview?.totalEvents ?? 0} total events`, tab: "events", icon: Calendar },
    { label: "Job Opportunities", value: overview?.jobOpportunities ?? "—", sub: "Career & referral posts", tab: "analytics", icon: Briefcase },
  ];

  const tabMeta = {
    overview: {
      title: "Admin Overview",
      subtitle: "Live portal health, pending approvals, department distribution, upcoming events, and recent posts.",
    },
    users: {
      title: "User Management",
      subtitle: "Manage students, alumni, roles, verification status, account activation, and access resets.",
    },
    content: {
      title: "Posts",
      subtitle: "Publish official announcements, approve pending posts, inspect comments, and resolve reports.",
    },
    events: {
      title: "Event Management",
      subtitle: "Track registrations, mark attendance, notify participants, and export attendance reports.",
    },
    announcements: { title: "Announcements", subtitle: "Publish and manage official announcements." },
    userReports: {
      title: "Reports",
      subtitle: "Review member reports and manage account moderation decisions.",
    },
    analytics: {
      title: "Reports & Analytics",
      subtitle: "Department, batch, company, mentorship, and placement analytics with Excel & PDF export.",
    },
  };

  const renderBarChart = (items, valueKey = "total", color = "#800000") => {
    const max = Math.max(...(items || []).map((i) => i[valueKey] || 0), 1);
    return (
      <div className={styles.barList}>
        {(items || []).length === 0 ? (
          <p style={{ color: "#7d6f6b", fontSize: 12 }}>No data available</p>
        ) : (
          items.map((item) => (
            <div key={item.label || item.company || item.department}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
                <span style={{ fontWeight: 600 }}>{item.label || item.company || item.department}</span>
                <span style={{ fontWeight: 700, color: "#800000" }}>{item[valueKey]}</span>
              </div>
              <div className={styles.barTrack}>
                <div
                  className={styles.barFill}
                  style={{
                    width: `${Math.round(((item[valueKey] || 0) / max) * 100)}%`,
                    background: color,
                  }}
                />
              </div>
            </div>
          ))
        )}
      </div>
    );
  };

  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <div className={styles.workspaceNav}>
          <div className={styles.workspaceLabel}>
            <span className={styles.workspaceIcon}><LayoutDashboard size={19} /></span>
            <span>Admin workspace</span>
          </div>
          <nav className={styles.sideNav} aria-label="Admin sections">
            {[
              { id: "overview", label: "Overview", icon: LayoutDashboard },
              { id: "users", label: "Users", icon: Users, badge: overview?.pendingUsers },
              { id: "content", label: "Posts", icon: FileText, badge: (overview?.pendingPosts || 0) + (overview?.reportedPosts || 0) },
              { id: "userReports", label: "Reports", icon: ShieldAlert, badge: overview?.openUserReports },
              { id: "announcements", label: "Announcements", icon: Megaphone },
              { id: "analytics", label: "Analytics", icon: BarChart3 },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button key={t.id} type="button" aria-current={activeTab === t.id ? "page" : undefined}
                  onClick={() => setActiveTab(t.id)}
                  className={`${styles.sideNavBtn} ${activeTab === t.id ? styles.sideNavBtnActive : ""}`}>
                  <Icon size={16} />
                  <span>{t.label}</span>
                  {t.badge > 0 && <span className={styles.sideBadge}>{t.badge}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        <main className={styles.main}>
          <header className={`${styles.topBar} ${activeTab === "overview" ? styles.overviewHero : ""}`}>
            {activeTab === "overview" && (
              <svg className={styles.heroPattern} viewBox="0 0 420 210" fill="none" aria-hidden="true" preserveAspectRatio="xMaxYMid slice">
                {Array.from({ length: 13 }, (_, i) => (
                  <ellipse key={i} cx="365" cy="105" rx={62 + i * 15} ry={42 + i * 11}
                    transform="rotate(-24 365 105)" />
                ))}
              </svg>
            )}
            <div className={styles.heroCopy}>
              <div className={styles.eyebrow}>
                {activeTab === "overview" ? <><span className={styles.liveDot} /> VEC Connect · Administration</> : "Admin workspace"}
              </div>
              <h1 className={styles.title}>{activeTab === "overview" ? "Portal overview" : tabMeta[activeTab]?.title}</h1>
              <p className={styles.subtitle}>{activeTab === "overview"
                ? "Monitor your alumni community and manage portal activity."
                : tabMeta[activeTab]?.subtitle}</p>
            </div>
            <div className={styles.headerActions}>
              <button type="button" className={styles.btnCream} onClick={() => {
                loadOverview(); loadAnalytics(); loadEvents(); loadContent();
                if (activeTab === "users") loadUsers();
                if (activeTab === "events" && selectedEventId) loadRegistrations(selectedEventId);
              }}><RefreshCw size={15} /> Refresh</button>
              {activeTab === "overview" ? (
                <button type="button" className={styles.btnGold} onClick={() => {
                  setActiveTab("users");
                  setUserModal({ mode: "create", data: { name: "", email: "", password: "", role: "ALUMNI", department: "", batch: "", company: "", designation: "" } });
                }}><Plus size={16} /> Create user</button>
              ) : (
                <button type="button" className={styles.btnCream} onClick={() => navigate("/admin/alumni-approval")}>
                  Approval queue <ArrowUpRight size={15} />
                </button>
              )}
            </div>
          </header>

        {/* 1. ADMIN OVERVIEW */}
        {activeTab === "overview" && (
          <>
            <div className={styles.sectionHeading}>
              <div><span className={styles.sectionKicker}>Community statistics</span><h2>Portal at a glance</h2></div>
            </div>
            <div className={styles.kpiGrid}>
              {kpiCards.map((k) => {
                const Icon = k.icon;
                return (
                  <button
                    key={k.label}
                    type="button"
                    className={`${styles.kpiCard} ${k.icon === Clock ? styles.attentionCard : ""}`}
                    onClick={() => setActiveTab(k.tab)}
                  >
                    <div>
                      <div className={styles.kpiLabel}>{k.label}</div>
                      <div className={styles.kpiValue}>{typeof k.value === "number" ? k.value.toLocaleString("en-IN") : k.value}</div>
                      <div className={styles.kpiSub}>{k.sub}</div>
                    </div>
                    <div className={styles.kpiIconBox}>
                      <Icon size={18} />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className={styles.sectionHeading}>
              <div><span className={styles.sectionKicker}>Workspace</span><h2>Activity &amp; insights</h2></div>
              <div className={styles.toolbar}>
                <button type="button" className={styles.btnCream} onClick={() => navigate("/admin/events?create=true")}><Calendar size={15} /> Create event</button>
                <button type="button" className={styles.btnCream} onClick={() => handleExportAnalytics("pdf")}><Download size={15} /> Export report</button>
              </div>
            </div>
            <div className={styles.overviewGrid}>
              {/* Pending Approvals & Moderation */}
              <div className={styles.card}>
                <div className={styles.cardHeader}>
                  <h2 className={styles.cardTitle}>
                    <ShieldAlert size={16} /> Pending Approvals &amp; Reports
                  </h2>
                  <button
                    type="button"
                    className={styles.miniBtn}
                    onClick={() => navigate("/admin/alumni-approval")}
                  >
                    Approval Queue →
                  </button>
                </div>
                {queues.pendingUsers.length === 0 &&
                queues.pendingPosts.length === 0 &&
                queues.reportedPosts.length === 0 ? (
                  <p style={{ fontSize: 13, color: "#7d6f6b" }}>All verification &amp; moderation queues are clear.</p>
                ) : (
                  <div className={styles.listStack}>
                    {queues.pendingUsers.map((u) => (
                      <div key={u._id} className={styles.listItem}>
                        <div style={{ minWidth: 0 }}>
                          <strong>{u.displayName || u.name}</strong>
                          <div style={{ fontSize: 11.5, color: "#7d6f6b" }}>{u.role} · {u.email}</div>
                        </div>
                        <button type="button" className={`${styles.miniBtn} ${styles.miniBtnPrimary}`} onClick={() => setActiveTab("users")}>
                          Review User
                        </button>
                      </div>
                    ))}
                    {queues.pendingPosts.map((p) => (
                      <div key={p._id} className={styles.listItem}>
                        <div style={{ minWidth: 0 }}>
                          <strong>{p.title || p.role}</strong>
                          <div style={{ fontSize: 11.5, color: "#7d6f6b" }}>Pending Post Approval</div>
                        </div>
                        <button type="button" className={styles.miniBtn} onClick={() => { setContentMode("pending"); setActiveTab("content"); }}>
                          Review Post
                        </button>
                      </div>
                    ))}
                    {queues.reportedPosts.map((p) => (
                      <div key={p._id} className={styles.listItem}>
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ color: "#b91c1c" }}>{p.title || p.role}</strong>
                          <div style={{ fontSize: 11.5, color: "#7d6f6b" }}>{p.reportCount} report(s)</div>
                        </div>
                        <button type="button" className={`${styles.miniBtn} ${styles.miniBtnDanger}`} onClick={() => { setActiveTab("userReports"); }}>
                          Moderate
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Mentorship & Placement Snapshot */}
              <div className={styles.card}>
                <div className={styles.cardHeader}>
                  <h2 className={styles.cardTitle}>
                    <Briefcase size={16} /> Mentorship &amp; Placement Snapshot
                  </h2>
                  <button type="button" className={styles.miniBtn} onClick={() => setActiveTab("analytics")}>
                    Full Reports →
                  </button>
                </div>
                <div className={styles.miniStatRow}>
                  <div className={styles.miniStatBox}>
                    <div className={styles.miniStatVal}>{analytics?.mentorshipStats?.APPROVED ?? 0}</div>
                    <div className={styles.miniStatLabel}>Active Mentors</div>
                  </div>
                  <div className={styles.miniStatBox}>
                    <div className={styles.miniStatVal}>{analytics?.mentorshipStats?.PENDING ?? 0}</div>
                    <div className={styles.miniStatLabel}>Pending Mentors</div>
                  </div>
                  <div className={styles.miniStatBox}>
                    <div className={styles.miniStatVal}>{analytics?.placementStats?.jobPosts ?? 0}</div>
                    <div className={styles.miniStatLabel}>Job Posts</div>
                  </div>
                  <div className={styles.miniStatBox}>
                    <div className={styles.miniStatVal}>{analytics?.placementStats?.referralPosts ?? 0}</div>
                    <div className={styles.miniStatLabel}>Referrals</div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" className={styles.btnCream} onClick={() => handleExportAnalytics("csv")}>
                    <FileSpreadsheet size={14} /> Export CSV
                  </button>
                  <button type="button" className={styles.btnGold} onClick={() => handleExportAnalytics("pdf")}>
                    <Download size={14} /> Export PDF
                  </button>
                </div>
              </div>

              {/* Department-Wise Alumni */}
              <div className={styles.card}>
                <div className={styles.cardHeader}>
                  <h2 className={styles.cardTitle}>
                    <GraduationCap size={16} /> Department-Wise Alumni
                  </h2>
                  <button type="button" className={styles.miniBtn} onClick={() => setActiveTab("analytics")}>
                    Details →
                  </button>
                </div>
                {renderBarChart((analytics?.departmentStats || []).slice(0, 6), "total", "#800000")}
              </div>

              {/* Top Hiring Companies */}
              <div className={styles.card}>
                <div className={styles.cardHeader}>
                  <h2 className={styles.cardTitle}>
                    <Building2 size={16} /> Top Alumni Employers
                  </h2>
                  <button type="button" className={styles.miniBtn} onClick={() => setActiveTab("analytics")}>
                    Details →
                  </button>
                </div>
                {renderBarChart((analytics?.companyStats || []).slice(0, 6), "total", "#d97706")}
              </div>

              {/* Upcoming Events */}
              <div className={styles.card}>
                <div className={styles.cardHeader}>
                  <h2 className={styles.cardTitle}>
                    <Calendar size={16} /> Upcoming &amp; Recent Events
                  </h2>
                  <button type="button" className={styles.miniBtn} onClick={() => setActiveTab("events")}>
                    Attendance →
                  </button>
                </div>
                {events.length === 0 ? (
                  <p style={{ fontSize: 13, color: "#7d6f6b" }}>No events found.</p>
                ) : (
                  <div className={styles.listStack}>
                    {events.slice(0, 4).map((ev) => (
                      <div key={ev._id || ev.id} className={styles.listItem}>
                        <div style={{ minWidth: 0 }}>
                          <strong>{ev.title}</strong>
                          <div style={{ fontSize: 11.5, color: "#7d6f6b" }}>
                            {ev.date ? new Date(ev.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "TBA"}
                            {ev.venue ? ` · ${ev.venue}` : ""}
                          </div>
                        </div>
                        <button
                          type="button"
                          className={styles.miniBtn}
                          onClick={() => {
                            setSelectedEventId(ev._id || ev.id);
                            setActiveTab("events");
                          }}
                        >
                          Manage
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Community Posts */}
              <div className={styles.card}>
                <div className={styles.cardHeader}>
                  <h2 className={styles.cardTitle}>
                    <FileText size={16} /> Recent Community Posts
                  </h2>
                  <button type="button" className={styles.miniBtn} onClick={() => setActiveTab("content")}>
                    All Posts →
                  </button>
                </div>
                {posts.length === 0 ? (
                  <p style={{ fontSize: 13, color: "#7d6f6b" }}>No posts found.</p>
                ) : (
                  <div className={styles.listStack}>
                    {posts.slice(0, 4).map((p) => (
                      <div key={p._id} className={styles.listItem}>
                        <div style={{ minWidth: 0 }}>
                          <strong>{p.title || p.role || "Post"}</strong>
                          <div style={{ fontSize: 11.5, color: "#7d6f6b" }}>
                            {p.author?.displayName || p.author?.name || "Member"} · {p.type || "Post"} · {p.likesCount ?? 0} likes
                          </div>
                        </div>
                        <button
                          type="button"
                          className={styles.miniBtn}
                          onClick={() => setPostModal(p)}
                        >
                          <Eye size={12} /> View
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* 2. USER MANAGEMENT */}
        {activeTab === "users" && importOpen && <UserImport onBack={() => setImportOpen(false)} onImported={loadUsers} />}
        {activeTab === "users" && !importOpen && (
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.toolbar}>
                <input
                  className={styles.input}
                  type="search"
                  placeholder="Search name, email..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
                <CustomSelect style={{ width: "auto", minWidth: 135 }} value={userRoleFilter} onChange={(e) => setUserRoleFilter(e.target.value)} aria-label="Filter by role">
                  <option value="ALL">All Roles</option>
                  <option value="STUDENT">Students</option>
                  <option value="ALUMNI">Alumni</option>
                  <option value="ADMIN">Admins</option>
                </CustomSelect>
                <CustomSelect style={{ width: "auto", minWidth: 155 }} value={userStatusFilter} onChange={(e) => setUserStatusFilter(e.target.value)} aria-label="Filter by status">
                  <option value="ALL">All Statuses</option>
                  <option value="APPROVED">Verified / Approved</option>
                  <option value="PENDING">Pending</option>
                  <option value="REJECTED">Rejected</option>
                </CustomSelect>
              </div>
              <div className={styles.toolbar}>
              <button type="button" className={styles.btnCream} onClick={() => setImportOpen(true)}>Import students</button>
              <button
                type="button"
                className={styles.btnMaroon}
                onClick={() =>
                  setUserModal({
                    mode: "create",
                    data: { name: "", email: "", password: "", role: "ALUMNI", department: "", batch: "", company: "", designation: "" },
                  })
                }
              >
                <Plus size={14} /> Create Account
              </button>
              </div>
            </div>

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Dept &amp; Batch</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{u.name}</div>
                        <div style={{ fontSize: 11.5, color: "#7d6f6b" }}>{u.email}</div>
                      </td>
                      <td style={{ fontWeight: 700, color: "#800000" }}>{u.role}</td>
                      <td>{[u.department, u.batch].filter(Boolean).join(" · ") || "—"}</td>
                      <td>
                        <span className={`${styles.badge} ${u.status === "APPROVED" ? styles.badgeSuccess : u.status === "REJECTED" ? styles.badgeDanger : styles.badgeWarn}`}>
                          {u.status}
                        </span>{" "}
                        {!u.isActive && <span className={`${styles.badge} ${styles.badgeDanger}`}>Inactive</span>}
                      </td>
                      <td>
                        <div className={styles.actionRow}>
                          <button type="button" className={styles.miniBtn} onClick={() => navigate(`/admin/profile/${u.id}`)}>
                            <Eye size={12} /> View
                          </button>
                          {u.status !== "APPROVED" && (
                            <button type="button" className={`${styles.miniBtn} ${styles.miniBtnPrimary}`} onClick={() => handleVerifyAlumni(u)}>
                              Verify
                            </button>
                          )}
                          <button type="button" className={styles.miniBtn} onClick={() => setUserModal({ mode: "edit", data: { ...u } })}>
                            <Pencil size={12} /> Edit
                          </button>
                          <button type="button" className={styles.miniBtn} onClick={() => handleToggleActive(u)}>
                            {u.isActive ? "Deactivate" : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. CONTENT MANAGEMENT */}
        {activeTab === "content" && (
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.toolbar}>
                <button type="button" className={contentMode === "published" ? styles.btnMaroon : styles.btnCream} onClick={() => setContentMode("published")}>
                  Published Posts
                </button>
                <button type="button" className={contentMode === "pending" ? styles.btnMaroon : styles.btnCream} onClick={() => setContentMode("pending")}>
                  Pending Approval
                </button>
                <button type="button" className={contentMode === "reported" ? styles.btnMaroon : styles.btnCream} onClick={() => setContentMode("reported")}>
                  Reported Posts
                </button>
              </div>
              {contentMode !== "pending" && (
                <input
                  className={styles.input}
                  type="search"
                  placeholder="Search posts..."
                  value={contentSearch}
                  onChange={(e) => setContentSearch(e.target.value)}
                />
              )}
            </div>

            <div className={styles.postCards}>
              {(contentMode === "pending" ? pendingPosts : posts).length === 0 ? <p>No posts found.</p> :
                (contentMode === "pending" ? pendingPosts : posts).map(p => <AdminPostCard key={p._id}
                  post={p} pending={contentMode === "pending"} onView={() => setPostModal({ ...p, isPending: contentMode === "pending" })}
                  onSaved={() => { loadContent(); loadOverview(); }}
                  onAction={async (action, id, commentId) => {
                    if (["remove", "reject", "comment"].includes(action) && !await confirmAction("Confirm this action?")) return;
                    try {
                      if (action === "approve") await approvePostAdmin(id);
                      if (action === "reject") await rejectPostAdmin(id);
                      if (action === "remove") await deleteAdminPost(id);
                      if (action === "dismiss") await dismissAdminPostReports(id);
                      if (action === "comment") await deleteAdminComment(id, commentId);
                      toast.success("Post updated"); loadContent(); loadOverview();
                    } catch (err) { toast.error(err.response?.data?.message || "Action failed"); }
                  }}/>)}
            </div>
          </div>
        )}

        {activeTab === "announcements" && (
          <div className={styles.twoCol}>
            <form className={styles.card} onSubmit={handlePublishAnnouncement} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div className={styles.cardHeader} style={{ marginBottom: 4 }}>
                <h2 className={styles.cardTitle}>New announcement</h2>
              </div>
              <input
                className={styles.input}
                placeholder="Announcement title..."
                value={announcementForm.title}
                onChange={(e) => setAnnouncementForm((s) => ({ ...s, title: e.target.value }))}
              />
              <textarea
                className={styles.textarea}
                rows={4}
                placeholder="Message to notify students and alumni..."
                value={announcementForm.content}
                onChange={(e) => setAnnouncementForm((s) => ({ ...s, content: e.target.value }))}
              />
              <input
                className={styles.input}
                placeholder="Optional link (https://...)"
                value={announcementForm.link}
                onChange={(e) => setAnnouncementForm((s) => ({ ...s, link: e.target.value }))}
              />
              <button type="submit" className={styles.btnGold} disabled={publishingAnnouncement}>
                <Megaphone size={14} />
                {publishingAnnouncement ? "Publishing..." : "Publish & Notify All"}
              </button>
            </form>
            <AnnouncementList refreshKey={announcementRevision} />
          </div>
        )}

        {activeTab === "userReports" && <AdminReports onViewPost={(p) => setPostModal(p)} />}

        {/* 5. REPORTS AND ANALYTICS */}
        {activeTab === "analytics" && (
          <>
            <UserAnalyticsReport />
            <div className={styles.card}>
              <div className={styles.cardHeader} style={{ marginBottom: 0, paddingBottom: 0, borderBottom: "none" }}>
                <div>
                  <h2 className={styles.cardTitle}>Reports &amp; Analytics</h2>
                  <p style={{ margin: "2px 0 0", fontSize: 12, color: "#7d6f6b" }}>
                    Department, Batch, Company, Mentorship &amp; Placement Statistics
                  </p>
                </div>
                <div className={styles.toolbar}>
                  <button type="button" className={styles.btnCream} onClick={() => handleExportAnalytics("csv")}>
                    <FileSpreadsheet size={14} /> Export Excel (.csv)
                  </button>
                  <button type="button" className={styles.btnGold} onClick={() => handleExportAnalytics("pdf")}>
                    <Download size={14} /> Export PDF Report
                  </button>
                </div>
              </div>
            </div>

            {analytics && (
              <div className={styles.analyticsGrid}>
                <div className={styles.card}>
                  <div className={styles.cardHeader}><h3 className={styles.cardTitle}>Department-Wise Alumni</h3></div>
                  {renderBarChart(analytics.departmentStats, "total", "#800000")}
                </div>

                <div className={styles.card}>
                  <div className={styles.cardHeader}><h3 className={styles.cardTitle}>Company-Wise Employment</h3></div>
                  {renderBarChart(analytics.companyStats, "total", "#f5b301")}
                </div>

                <div className={styles.card}>
                  <div className={styles.cardHeader}><h3 className={styles.cardTitle}>Batch-Wise Alumni</h3></div>
                  {renderBarChart(analytics.batchStats, "total", "#800000")}
                </div>

                <div className={styles.card}>
                  <div className={styles.cardHeader}><h3 className={styles.cardTitle}>Mentorship &amp; Placement Stats</h3></div>
                  <div className={styles.kpiGrid} style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
                    <div className={styles.kpiCard}>
                      <div className={styles.kpiLabel}>Approved Mentors</div>
                      <div className={styles.kpiValue}>{analytics.mentorshipStats?.APPROVED ?? 0}</div>
                    </div>
                    <div className={styles.kpiCard}>
                      <div className={styles.kpiLabel}>Pending Mentors</div>
                      <div className={styles.kpiValue}>{analytics.mentorshipStats?.PENDING ?? 0}</div>
                    </div>
                    <div className={styles.kpiCard}>
                      <div className={styles.kpiLabel}>Job &amp; Intern Posts</div>
                      <div className={styles.kpiValue}>{analytics.placementStats?.jobPosts ?? 0}</div>
                    </div>
                    <div className={styles.kpiCard}>
                      <div className={styles.kpiLabel}>Referral Posts</div>
                      <div className={styles.kpiValue}>{analytics.placementStats?.referralPosts ?? 0}</div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
        </main>
      </div>

      {/* Post Details Modal */}
      {postModal && (
        <div className={styles.modalOverlay} onClick={() => setPostModal(null)}>
          <div
            className={styles.modalCard}
            style={{ maxWidth: 640, maxHeight: "85vh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
              <div>
                <h2 className={styles.cardTitle}>{postModal.title || postModal.role || "Post Details"}</h2>
                <div style={{ fontSize: 12, color: "#7d6f6b", marginTop: 2 }}>
                  By {postModal.author?.displayName || postModal.author?.name || "Member"}
                  {postModal.createdAt ? ` · ${new Date(postModal.createdAt).toLocaleDateString("en-IN")}` : ""}
                </div>
              </div>
              <button type="button" className={styles.miniBtn} onClick={() => setPostModal(null)}>
                Close
              </button>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, fontSize: 12 }}>
              {postModal.company && <span className={`${styles.badge} ${styles.badgeWarn}`}>{postModal.company}</span>}
              {postModal.role && <span className={`${styles.badge} ${styles.badgeWarn}`}>{postModal.role}</span>}
              {postModal.location && <span className={`${styles.badge} ${styles.badgeWarn}`}>{postModal.location}</span>}
              {postModal.type && <span className={`${styles.badge} ${styles.badgeSuccess}`}>{postModal.type}</span>}
              {postModal.package && <span className={`${styles.badge} ${styles.badgeWarn}`}>{postModal.package}</span>}
            </div>

            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
              {postModal.content || "No description provided."}
            </p>

            {Array.isArray(postModal.skills) && postModal.skills.length > 0 && (
              <div style={{ fontSize: 12, color: "#5c4943" }}>
                <strong>Skills:</strong> {postModal.skills.join(", ")}
              </div>
            )}

            {Array.isArray(postModal.reports) && postModal.reports.length > 0 && (
              <div style={{ padding: 10, borderRadius: 12, background: "#fef2f2", border: "1px solid #fecaca", fontSize: 12 }}>
                <strong style={{ color: "#b91c1c" }}>Reports ({postModal.reports.length}):</strong>
                <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                  {postModal.reports.map((r, i) => (
                    <li key={i}>{r.reason}{r.note ? ` — ${r.note}` : ""}</li>
                  ))}
                </ul>
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, paddingTop: 6 }}>
              {!postModal.isPending && (
                <button
                  type="button"
                  className={styles.btnCream}
                  onClick={() => {
                    const id = postModal._id;
                    setPostModal(null);
                    navigate(`/admin#job-${id}`);
                  }}
                >
                  Open in Feed
                </button>
              )}
              <button type="button" className={styles.btnMaroon} onClick={() => setPostModal(null)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit User Modal */}
      {userModal && (
        <div className={styles.modalOverlay} onClick={() => setUserModal(null)}>
          <form className={styles.modalCard} onClick={(e) => e.stopPropagation()} onSubmit={handleSaveUserModal}>
            <h2 className={styles.cardTitle}>
              {userModal.mode === "create" ? "Create User Account" : "Edit User Account"}
            </h2>
            <input
              className={styles.input}
              placeholder="Full Name"
              required
              value={userModal.data.name || ""}
              onChange={(e) => setUserModal((m) => ({ ...m, data: { ...m.data, name: e.target.value } }))}
            />
            {userModal.mode === "create" && (
              <>
                <input
                  className={styles.input}
                  type="email"
                  placeholder="Email"
                  required
                  value={userModal.data.email || ""}
                  onChange={(e) => setUserModal((m) => ({ ...m, data: { ...m.data, email: e.target.value } }))}
                />
                <input
                  className={styles.input}
                  type="password"
                  placeholder="Initial Password"
                  required
                  value={userModal.data.password || ""}
                  onChange={(e) => setUserModal((m) => ({ ...m, data: { ...m.data, password: e.target.value } }))}
                />
              </>
            )}
            <CustomSelect
              value={userModal.data.role || "ALUMNI"}
              onChange={(e) => setUserModal((m) => ({ ...m, data: { ...m.data, role: e.target.value } }))}
              aria-label="User role"
            >
              <option value="STUDENT">STUDENT</option>
              <option value="ALUMNI">ALUMNI</option>
              <option value="ADMIN">ADMIN</option>
            </CustomSelect>
            {userModal.data.role !== "ADMIN" && <AcademicFields data={userModal.data} inputClass={styles.input}
              onChange={patch => setUserModal(m => ({ ...m, data: { ...m.data, ...patch } }))}/>}
            <input
              className={styles.input}
              placeholder="Company"
              value={userModal.data.company || ""}
              onChange={(e) => setUserModal((m) => ({ ...m, data: { ...m.data, company: e.target.value } }))}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className={styles.btnCream} onClick={() => setUserModal(null)}>
                Cancel
              </button>
              <button type="submit" className={styles.btnMaroon}>
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
