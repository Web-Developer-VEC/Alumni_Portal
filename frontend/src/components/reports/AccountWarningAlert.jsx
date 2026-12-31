import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { AlertTriangle, X } from "lucide-react";
import { getToken } from "../../api/session";
import { fetchNotifications, markNotificationReadApi } from "../../api/notifications";

const WARNING_SESSION_KEY = "vec_account_warning_seen";

export default function AccountWarningAlert() {
  const location = useLocation();
  const [warnings, setWarnings] = useState([]);
  const [busy, setBusy] = useState(false);

  const token = getToken();

  useEffect(() => {
    if (!token) {
      try {
        sessionStorage.removeItem(WARNING_SESSION_KEY);
      } catch {
        // ignore storage errors
      }
      setWarnings([]);
      return;
    }

    let seenToken = null;
    try {
      seenToken = sessionStorage.getItem(WARNING_SESSION_KEY);
    } catch {
      seenToken = null;
    }
    if (seenToken === token) return;

    let active = true;
    fetchNotifications()
      .then((res) => {
        if (!active) return;
        try {
          sessionStorage.setItem(WARNING_SESSION_KEY, token);
        } catch {
          // ignore storage errors
        }
        const list = Array.isArray(res?.notifications)
          ? res.notifications
          : Array.isArray(res?.data)
            ? res.data
            : [];
        const unreadWarnings = list.filter(
          (n) => n.unread !== false && /warning/i.test(String(n.typeLabel || ""))
        );
        if (unreadWarnings.length > 0) {
          setWarnings(unreadWarnings);
        }
      })
      .catch(() => {
        // ignore transient errors so it can retry
      });

    return () => {
      active = false;
    };
  }, [token, location.pathname]);

  useEffect(() => {
    if (warnings.length === 0) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) setWarnings([]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [warnings.length, busy]);

  if (warnings.length === 0) return null;

  const current = warnings[0];
  const warningId = current._id || current.id;

  const handleAcknowledge = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (warningId) {
        await markNotificationReadApi(warningId);
      }
    } catch {
      // Non-blocking
    } finally {
      setBusy(false);
      setWarnings((prev) => prev.slice(1));
    }
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="account-warning-title"
      onClick={() => !busy && setWarnings([])}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1250,
        background: "rgba(24, 12, 12, 0.58)",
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
          border: "1px solid #fecaca",
          borderTop: "5px solid #d97706",
          boxShadow: "0 20px 50px rgba(42, 26, 26, 0.28)",
          padding: "22px",
          color: "#2a1a1a",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "14px",
                background: "#fef3c7",
                border: "1px solid #fde68a",
                color: "#b45309",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <AlertTriangle size={22} />
            </div>
            <div>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: "#b45309",
                }}
              >
                Admin Account Warning
              </span>
              <h2
                id="account-warning-title"
                style={{ margin: "2px 0 0", fontSize: "18px", fontWeight: 800, color: "#2a1a1a" }}
              >
                {current.typeLabel || "Account Warning"}
              </h2>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close warning"
            onClick={() => !busy && setWarnings([])}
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

        <div
          style={{
            padding: "12px 14px",
            borderRadius: "12px",
            background: "#fffbeb",
            border: "1px solid #fde68a",
            fontSize: "13.5px",
            lineHeight: 1.55,
            color: "#3d2c2a",
            whiteSpace: "pre-wrap",
          }}
        >
          {current.description || current.context || "Please review our community guidelines."}
        </div>

        {warnings.length > 1 && (
          <div style={{ fontSize: "12px", color: "#7d6f6b" }}>
            {warnings.length - 1} more unread warning(s)
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
          <button
            type="button"
            onClick={handleAcknowledge}
            disabled={busy}
            style={{
              padding: "9px 16px",
              borderRadius: "11px",
              border: "none",
              background: "#800000",
              color: "#ffffff",
              fontSize: "12.5px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {busy ? "Acknowledging..." : "I Understand"}
          </button>
        </div>
      </div>
    </div>
  );
}
