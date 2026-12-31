import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { io } from "socket.io-client";
import { getRole, getToken, getUser } from "../../api/session";
import { BACKEND_URL } from "../../utils/apiBase";

const ANDROID_CHANNEL_ID = "vec-connect-alerts";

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
    const navigate = useNavigate();

    const token = getToken();
    const currentUser = getUser();
    const currentRole = String(
        getRole() || currentUser?.role || "STUDENT"
    ).toUpperCase();

    useEffect(() => {
        if (!token) return;

        if (Capacitor.isNativePlatform()) {
            LocalNotifications.requestPermissions().catch(() => {});
            LocalNotifications.createChannel({
                id: ANDROID_CHANNEL_ID,
                name: "VEC Connect Alerts",
                description: "Messages, posts, events, and account updates",
                importance: 4,
                visibility: 1,
            }).catch(() => {});

            const actionHandle = LocalNotifications.addListener(
                "localNotificationActionPerformed",
                (event) => {
                    const route = event?.notification?.extra?.route;
                    if (route) navigate(route);
                }
            );

            return () => {
                actionHandle.then((h) => h.remove()).catch(() => {});
            };
        }

        if (typeof window !== "undefined" && "Notification" in window) {
            if (window.Notification.permission === "default") {
                const askOnInteraction = () => {
                    if (window.Notification.permission === "default") {
                        window.Notification.requestPermission().catch(() => {});
                    }
                    window.removeEventListener("pointerdown", askOnInteraction);
                    window.removeEventListener("keydown", askOnInteraction);
                };
                window.Notification.requestPermission().catch(() => {});
                window.addEventListener("pointerdown", askOnInteraction, { once: true });
                window.addEventListener("keydown", askOnInteraction, { once: true });
                return () => {
                    window.removeEventListener("pointerdown", askOnInteraction);
                    window.removeEventListener("keydown", askOnInteraction);
                };
            }
        }
    }, [token, navigate]);

    useEffect(() => {
        if (!token) return;

        const socket = io(BACKEND_URL, {
            auth: { token },
        });

        socket.on("notification:new", async (notif) => {
            if (!notif) return;

            const title = notif.typeLabel || "VEC Connect";
            const body = notif.description || notif.preview || "New update";
            const route = resolveNotificationRoute(notif, currentRole);

            if (Capacitor.isNativePlatform()) {
                try {
                    const perm = await LocalNotifications.checkPermissions();
                    if (perm.display === "granted") {
                        await LocalNotifications.schedule({
                            notifications: [
                                {
                                    id: Math.floor(Date.now() % 2147483647),
                                    title,
                                    body,
                                    channelId: ANDROID_CHANNEL_ID,
                                    extra: { route },
                                },
                            ],
                        });
                    }
                } catch {}
                return;
            }

            if (
                typeof window !== "undefined" &&
                "Notification" in window &&
                window.Notification.permission === "granted"
            ) {
                try {
                    const n = new window.Notification(title, {
                        body,
                        icon: "/vec-logo.png",
                        tag: notif._id || undefined,
                    });
                    n.onclick = () => {
                        window.focus();
                        navigate(route);
                        n.close();
                    };
                } catch {}
            }
        });

        return () => {
            socket.disconnect();
        };
    }, [token, currentRole, navigate]);

    return null;
};

export default BrowserNotificationListener;
