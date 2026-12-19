import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import { getRole, getToken, getUser } from "../../api/session";

const resolveNotificationRoute = (notif, role) => {
    const r = String(role || "").toUpperCase();
    const basePath =
        r === "ADMIN" ? "/admin" : r === "ALUMNI" ? "/alumni" : "/student";

    let path = notif?.targetUrl;
    if (!path) {
        switch (notif?.category) {
            case "messages":
                path = "/messages";
                break;
            case "approvals":
                path = String(notif?.typeLabel || "")
                    .toLowerCase()
                    .includes("alumni")
                    ? "/alumni-approval"
                    : "/post-approval";
                break;
            case "connections":
                path = "/members";
                break;
            case "posts":
            case "likes":
            case "comments":
                path = "";
                break;
            default:
                path = "/events";
                break;
        }
    }

    if (path === "/messages" && notif?.referenceId) {
        return `${basePath}/messages?conversationId=${encodeURIComponent(
            notif.referenceId
        )}`;
    }
    if (path === "" && notif?.referenceId) {
        return `${basePath}#job-${notif.referenceId}`;
    }
    return `${basePath}${path}`;
};

const BrowserNotificationListener = () => {
    const location = useLocation();
    const navigate = useNavigate();

    const token = getToken();
    const currentUser = getUser();
    const currentRole = String(
        getRole() || currentUser?.role || "STUDENT"
    ).toUpperCase();

    useEffect(() => {
        if (!token) return;
        if (typeof window !== "undefined" && "Notification" in window) {
            if (window.Notification.permission === "default") {
                window.Notification.requestPermission().catch(() => {});
            }
        }
    }, [token, location.pathname]);

    useEffect(() => {
        if (!token) return;

        const socket = io(import.meta.env.VITE_URL, {
            auth: { token },
        });

        socket.on("notification:new", (notif) => {
            if (!notif) return;

            if (
                typeof window !== "undefined" &&
                "Notification" in window &&
                window.Notification.permission === "granted"
            ) {
                const sender = notif.sender || {};
                const senderName =
                    sender.displayName ||
                    sender.name ||
                    sender.email ||
                    "Alumni Portal";
                const title = `${notif.typeLabel || "Notification"} • ${senderName}`;
                const body = [notif.description, notif.preview]
                    .filter(Boolean)
                    .join(" ");

                const browserNotif = new window.Notification(title, {
                    body,
                    tag: notif._id || undefined,
                });

                browserNotif.onclick = () => {
                    window.focus();
                    navigate(resolveNotificationRoute(notif, currentRole));
                    browserNotif.close();
                };
            }
        });

        return () => {
            socket.disconnect();
        };
    }, [token, currentRole, navigate]);

    return null;
};

export default BrowserNotificationListener;
