import React, { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  UsersRound,
  Plus,
  Calendar,
  Images
} from "lucide-react";
import styles from "./Footer1.module.css";

const BottomNav = () => {
  const navigate = useNavigate();
  const location = useLocation();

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
  )
    .trim()
    .toUpperCase();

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
            {
              id: "home",
              label: "Home",
              icon: Home,
              path: "/alumni"
            },
            {
              id: "members",
              label: "Members",
              icon: UsersRound,
              path: "/alumni/members"
            }
          ],

          center: {
            id: "add-post",
            label: "Add Post",
            icon: Plus,
            path: "/alumni/createpost"
          },

          right: [
            {
              id: "events",
              label: "Events",
              icon: Calendar,
              path: "/alumni/events"
            },
            {
              id: "gallery",
              label: "Gallery",
              icon: Images,
              path: "/alumni/gallery"
            }
          ]
        };

      case "ADMIN":
        return {
          left: [
            {
              id: "home",
              label: "Home",
              icon: Home,
              path: "/admin"
            },
            {
              id: "members",
              label: "Members",
              icon: UsersRound,
              path: "/admin/members"
            }
          ],

          center: null,

          right: [
            {
              id: "events",
              label: "Events",
              icon: Calendar,
              path: "/admin/events"
            },
            {
              id: "gallery",
              label: "Gallery",
              icon: Images,
              path: "/admin/gallery"
            }
          ]
        };

      case "STUDENT":
      default:
        return {
          left: [
            {
              id: "home",
              label: "Home",
              icon: Home,
              path: "/student"
            },
            {
              id: "alumni",
              label: "Alumni",
              icon: UsersRound,
              path: "/student/members"
            }
          ],

          center: null,

          right: [
            {
              id: "events",
              label: "Events",
              icon: Calendar,
              path: "/student/events"
            },
            {
              id: "gallery",
              label: "Gallery",
              icon: Images,
              path: "/student/gallery"
            }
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
        className={`${styles.navItem} ${
          active ? styles.active : ""
        }`}
        onClick={() => handleNavigation(item.path)}
      >
        <span className={styles.iconWrapper}>
          <Icon
            size={21}
            strokeWidth={active ? 2.3 : 1.8}
          />

          {active && (
            <span className={styles.activeDot} />
          )}
        </span>

        <span className={styles.label}>
          {item.label}
        </span>
      </button>
    );
  };

  const CenterIcon = navigation.center?.icon;

  const hasCenter = Boolean(
    navigation.center && CenterIcon
  );

  return (
    <footer className={styles.footer}>
      <div
        className={`${styles.navigation} ${
          hasCenter ? styles.hasCenter : ""
        }`}
      >
        <div className={`${styles.navGroup} ${styles.left}`}>
          {navigation.left.map(renderNavItem)}
        </div>

        {hasCenter && (
          <div className={styles.centerAction}>
            <button
              type="button"
              className={`${styles.plusButton} ${
                isActive(navigation.center.path)
                  ? styles.plusActive
                  : ""
              }`}
              onClick={() =>
                handleNavigation(navigation.center.path)
              }
              aria-label={navigation.center.label}
            >
              <span className={styles.plusInner}>
                <CenterIcon
                  size={27}
                  strokeWidth={2.3}
                />
              </span>
            </button>

            <span className={styles.plusLabel}>
              {navigation.center.label}
            </span>
          </div>
        )}

        <div className={`${styles.navGroup} ${styles.right}`}>
          {navigation.right.map(renderNavItem)}
        </div>
      </div>
    </footer>
  );
};

export default BottomNav;