
import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  UsersRound,
  Plus,
  Calendar,
  Images,
  MessageCircle,
  Bell,
  Image
} from "lucide-react";
import styles from "./Footer1.module.css";

const BottomNav = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [hideForChat, setHideForChat] = useState(false);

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

    return (
      <button
        key={item.id}
        type="button"
        className={`${styles.navItem} ${active ? styles.active : ""}`}
        onClick={() => handleNavigation(item.path)}
      >
        <span className={styles.iconWrapper}>
          <Icon size={21} strokeWidth={active ? 2.3 : 1.8} />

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
