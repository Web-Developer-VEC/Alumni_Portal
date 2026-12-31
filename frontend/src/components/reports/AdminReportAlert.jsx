import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ShieldAlert, FileWarning, UserX, X } from "lucide-react";
import { getRole, getToken, getUser } from "../../api/session";
import { getAdminOverview } from "../../api/adminDashboard";

const ALERT_SESSION_KEY = "vec_admin_report_alert_seen";

export default function AdminReportAlert() {
  const navigate = useNavigate();
  const location = useLocation();
  const [counts, setCounts] = useState(null);

  const token = getToken();
  const user = getUser();
  const role = String(getRole() || user?.role || "").toUpperCase();

  useEffect(() => {
    if (!token || role !== "ADMIN") {
      try {
        sessionStorage.removeItem(ALERT_SESSION_KEY);
      } catch {
        // ignore storage errors
      }
      setCounts(null);
      return;
    }

    let seenToken = null;
    try {
      seenToken = sessionStorage.getItem(ALERT_SESSION_KEY);
    } catch {
      seenToken = null;
    }

    if (seenToken === token) return;

    let active = true;
    getAdminOverview()
      .then((res) => {
        if (!active) return;
        try {
          sessionStorage.setItem(ALERT_SESSION_KEY, token);
        } catch {
          // ignore storage errors
        }
        const reportedPosts = Number(res?.overview?.reportedPosts || 0);
        const openUserReports = Number(res?.overview?.openUserReports || 0);
        if (reportedPosts > 0 || openUserReports > 0) {
          setCounts({ reportedPosts, openUserReports });
        }
      })
      .catch(() => {
        // Non-blocking: do not mark seen on transient error
      });

    return () => {
      active = false;
    };
  }, [token, role, location.pathname]);

  useEffect(() => {
    if (!counts) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setCounts(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [counts]);

  if (!counts) return null;

  const { reportedPosts, openUserReports } = counts;
  const total = reportedPosts + openUserReports;

  const goTo = (url) => {
    setCounts(null);
    navigate(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-report-alert-title"
      onClick={() => setCounts(null)}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1200,
        background: "rgba(24, 12, 12, 0.56)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        fontFamily: '"Poppins", system-ui, -apple-system, sans-serif',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: "460px",
          background: "#ffffff",
          borderRadius: "22px",
          border: "1px solid #eadfd5",
          borderTop: "5px solid #800000",
          boxShadow: "0 20px 50px rgba(42, 26, 26, 0.25)",
          padding: "22px",
          color: "#2a1a1a",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "14px",
                background: "#fef2f2",
                border: "1px solid #fecaca",
                color: "#b91c1c",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <ShieldAlert size={22} />
            </div>
            <div>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: "#800000",
                }}
              >
                Admin Moderation Alert
              </span>
              <h2
                id="admin-report-alert-title"
                style={{ margin: "2px 0 0", fontSize: "18px", fontWeight: 800, color: "#2a1a1a" }}
              >
                {total} Active Report{total === 1 ? "" : "s"} Need Review
              </h2>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close alert"
            onClick={() => setCounts(null)}
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "10px",
              border: "1px solid #eadfd5",
              background: "#faf7f3",
              color: "#5e4c49",
              display: "grid",
              placeItems: "center",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <X size={16} />
          </button>
        </div>

        <p style={{ margin: 0, fontSize: "13px", color: "#5e4c49", lineHeight: 1.5 }}>
          There are unresolved community reports waiting for admin moderation.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
          <div
            style={{
              padding: "12px",
              borderRadius: "14px",
              background: reportedPosts > 0 ? "#fbf3e4" : "#faf7f3",
              border: `1px solid ${reportedPosts > 0 ? "#f5b301" : "#eadfd5"}`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: 700, color: "#800000" }}>
              <FileWarning size={15} />
              <span>Reported Posts</span>
            </div>
            <div style={{ marginTop: "4px", fontSize: "24px", fontWeight: 800, color: "#2a1a1a" }}>
              {reportedPosts}
            </div>
          </div>

          <div
            style={{
              padding: "12px",
              borderRadius: "14px",
              background: openUserReports > 0 ? "#fef2f2" : "#faf7f3",
              border: `1px solid ${openUserReports > 0 ? "#fecaca" : "#eadfd5"}`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: 700, color: "#b91c1c" }}>
              <UserX size={15} />
              <span>User Reports</span>
            </div>
            <div style={{ marginTop: "4px", fontSize: "24px", fontWeight: 800, color: "#2a1a1a" }}>
              {openUserReports}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", justifyContent: "flex-end" }}>
          {reportedPosts > 0 && (
            <button
              type="button"
              onClick={() => goTo("/admin/dashboard?tab=content&mode=reported")}
              style={{
                padding: "9px 14px",
                borderRadius: "11px",
                border: "1px solid #e0a300",
                background: "#f5b301",
                color: "#2a1a1a",
                fontSize: "12.5px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Review Reported Posts
            </button>
          )}
          {openUserReports > 0 && (
            <button
              type="button"
              onClick={() => goTo("/admin/dashboard?tab=userReports")}
              style={{
                padding: "9px 14px",
                borderRadius: "11px",
                border: "1px solid #800000",
                background: "#800000",
                color: "#ffffff",
                fontSize: "12.5px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Review User Reports
            </button>
          )}
          <button
            type="button"
            onClick={() => setCounts(null)}
            style={{
              padding: "9px 14px",
              borderRadius: "11px",
              border: "1px solid #eadfd5",
              background: "#faf7f3",
              color: "#5e4c49",
              fontSize: "12.5px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
