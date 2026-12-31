
import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  LayoutDashboard,
  UsersRound,
  Plus,
  Calendar,
  Images,
  MessageCircle,
  Bell,
  Image
} from "lucide-react";
import styles from "./Footer1.module.css";
import { io } from "socket.io-client";
import { getToken } from "../../api/session";
import { fetchNotifications } from "../../api/notifications";
import { fetchConversations } from "../../api/messages";
import { BACKEND_URL } from "../../utils/apiBase";

const BottomNav = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [hideForChat, setHideForChat] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);

  useEffect(() => {
    const onToggle = (event) => setHideForChat(Boolean(event?.detail));
    window.addEventListener("mobile-chat-toggle", onToggle);
    return () => window.removeEventListener("mobile-chat-toggle", onToggle);
  }, []);

  useEffect(() => {
    if (!location.pathname.includes("/messages")) {
      setHideForChat(false);
    }
  }, [location.pathname]);

  const getUser = () => {
    try {
      const sessionUser = sessionStorage.getItem("user");

      if (sessionUser) {
        return JSON.parse(sessionUser);
      }

      const localUser = localStorage.getItem("user");

      if (localUser) {
        return JSON.parse(localUser);
      }

      return null;
    } catch (error) {
      console.error("Unable to read logged-in user:", error);
      return null;
    }
  };

  const user = getUser();

  const role = String(
    user?.role ||
    user?.userRole ||
    user?.user_role ||
    "STUDENT"
  ).trim().toUpperCase();

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    let mounted = true;

    const refreshCounts = async () => {
      try {
        const notifRes = await fetchNotifications("all", 1, 1);
        if (mounted) {
          setUnreadNotifications(Number(notifRes?.unreadCount || 0));
        }
      } catch {
        // ignore
      }

      if (role !== "ADMIN") {
        try {
          const convRes = await fetchConversations("all");
          if (mounted) {
            const totalUnread = (convRes?.conversations || [])
              .filter((c) => c.status !== "REJECTED")
              .reduce((sum, c) => sum + Number(c.unreadCount || 0), 0);
            setUnreadMessages(totalUnread);
          }
        } catch {
          // ignore
        }
      }
    };

    refreshCounts();
    window.addEventListener("notifications:updated", refreshCounts);

    return () => {
      mounted = false;
      window.removeEventListener("notifications:updated", refreshCounts);
    };
  }, [location.pathname, role]);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const myId = user?.id || user?._id;
    const socket = io(BACKEND_URL, {
      auth: { token },
    });

    socket.on("notification:new", () => {
      setUnreadNotifications((prev) => prev + 1);
    });

    socket.on("message:new", ({ message }) => {
      const senderId =
        typeof message?.sender === "object"
          ? message?.sender?._id || message?.sender?.id
          : message?.sender;
      if (senderId && senderId !== myId) {
        setUnreadMessages((prev) => prev + 1);
      }
    });

    socket.on("message:read", () => {
      if (role === "ADMIN") return;
      fetchConversations("all")
        .then((convRes) => {
          const totalUnread = (convRes?.conversations || [])
            .filter((c) => c.status !== "REJECTED")
            .reduce((sum, c) => sum + Number(c.unreadCount || 0), 0);
          setUnreadMessages(totalUnread);
        })
        .catch(() => {});
    });

    return () => {
      socket.disconnect();
    };
  }, [role]);

  const basePath = useMemo(() => {
    switch (role) {
      case "ADMIN":
        return "/admin";
      case "ALUMNI":
        return "/alumni";
      case "STUDENT":
      default:
        return "/student";
    }
  }, [role]);

  const navigation = useMemo(() => {
    switch (role) {
      case "ALUMNI":
        return {
          left: [
            { id: "home", label: "Home", icon: Home, path: "/alumni" },
            { id: "members", label: "Members", icon: UsersRound, path: "/alumni/members" },
            { id: "events", label: "Events", icon: Calendar, path: "/alumni/events" }
          ],
          center: {
            id: "add-post",
            label: "Add Post",
            icon: Plus,
            path: "/alumni/createpost"
          },
          right: [
            { id: "gallery", label: "Gallery", icon: Images, path: "/alumni/gallery" },
            { id: "message", label: "Message", icon: MessageCircle, path: "/alumni/messages" },
            { id: "notification", label: "Notification", icon: Bell, path: "/alumni/notifications" }
          ]
        };

      case "ADMIN":
        return {
          left: [
            { id: "home", label: "Home", icon: Home, path: "/admin" },
            { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, path: "/admin/dashboard" },
            { id: "members", label: "Members", icon: UsersRound, path: "/admin/members" }
          ],
          center: [{ id: "events", label: "Events", icon: Calendar, path: "/admin/events" }],
          right: [
            { id: "gallery", label: "Gallery", icon: Image, path: "/admin/gallery" },
            { id: "notifications", label: "Notifications", icon: Bell, path: "/admin/notifications" }
          ]
        };

      case "STUDENT":
      default:
        return {
          left: [
            { id: "home", label: "Home", icon: Home, path: "/student" },
            { id: "alumni", label: "Alumni", icon: UsersRound, path: "/student/members" }
          ],
          center: [
            { id: "events", label: "Events", icon: Calendar, path: "/student/events" },
            { id: "gallery", label: "Gallery", icon: Images, path: "/student/gallery" }
          ],
          right: [
            { id: "messages", label: "Message", icon: MessageCircle, path: "/student/messages" },
            { id: "notifications", label: "Notifications", icon: Bell, path: "/student/notifications" }
          ]
        };
    }
  }, [role]);

  const isActive = (path) => {
    if (path === basePath) {
      return location.pathname === basePath;
    }

    return location.pathname.startsWith(path);
  };

  const handleNavigation = (path) => {
    if (!path) return;
    navigate(path);
  };

  const renderNavItem = (item) => {
    if (!item) return null;

    const Icon = item.icon;
    const active = isActive(item.path);
    const isNotif =
      item.id === "notification" || item.id === "notifications";
    const isMsg = item.id === "message" || item.id === "messages";
    const badgeCount = isNotif
      ? unreadNotifications
      : isMsg
        ? unreadMessages
        : 0;

    return (
      <button
        key={item.id}
        type="button"
        className={`${styles.navItem} ${active ? styles.active : ""}`}
        onClick={() => handleNavigation(item.path)}
      >
        <span className={styles.iconWrapper} style={{ position: "relative" }}>
          <Icon size={21} strokeWidth={active ? 2.3 : 1.8} />

          {badgeCount > 0 && (
            <span
              style={{
                position: "absolute",
                top: "-6px",
                right: "-8px",
                minWidth: "16px",
                height: "16px",
                padding: "0 4px",
                borderRadius: "999px",
                background: "#f5b301",
                color: "#ffffff",
                fontSize: "10px",
                fontWeight: 700,
                lineHeight: "16px",
                textAlign: "center",
                boxShadow: "0 0 0 2px #ffffff",
              }}
            >
              {badgeCount > 99 ? "99+" : badgeCount}
            </span>
          )}

          {active && <span className={styles.activeDot} />}
        </span>

        <span className={styles.label}>{item.label}</span>
      </button>
    );
  };

  const hasCenter = Boolean(
    navigation.center &&
    !Array.isArray(navigation.center) &&
    navigation.center.icon
  );

  const isAdmin = role === "ADMIN";
  if (hideForChat) return null;

  return (
    <footer className={styles.footer}>
      <div
        className={`${styles.navigation} ${hasCenter ? styles.hasCenter : ""} ${isAdmin ? styles.adminNav : ""
          }`}
      >
        <div className={`${styles.navGroup} ${styles.left}`}>
          {navigation.left.map(renderNavItem)}
        </div>

        {Array.isArray(navigation.center) ? (
          <div className={`${styles.navGroup} ${styles.centerItems}`}>
            {navigation.center.map(renderNavItem)}
          </div>
        ) : hasCenter ? (
          <div className={styles.centerAction}>
            <button
              type="button"
              className={`${styles.plusButton} ${isActive(navigation.center.path) ? styles.plusActive : ""
                }`}
              onClick={() => handleNavigation(navigation.center.path)}
              aria-label={navigation.center.label}
            >
              <span className={styles.plusInner}>
                <navigation.center.icon size={27} strokeWidth={2.3} />
              </span>
            </button>

            <span className={styles.plusLabel}>
              {navigation.center.label}
            </span>
          </div>
        ) : null}

        <div className={`${styles.navGroup} ${styles.right}`}>
          {navigation.right.map(renderNavItem)}
        </div>
      </div>
    </footer>
  );
};

export default BottomNav;
