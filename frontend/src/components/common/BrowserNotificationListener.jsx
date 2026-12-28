import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { io } from "socket.io-client";
import { getRole, getToken, getUser } from "../../api/session";
import { BACKEND_URL } from "../../utils/apiBase";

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

        const socket = io(BACKEND_URL, {
            auth: { token },
        });

        socket.on("notification:new", (notif) => {
            if (!notif) return;

            const title = notif.typeLabel || "Notification";
            toast.info(`${title}: ${notif.description || notif.preview || "New update"}`, {
                toastId: notif._id || undefined,
                onClick: () => navigate(resolveNotificationRoute(notif, currentRole)),
                autoClose: 6000,
            });
        });

        return () => {
            socket.disconnect();
        };
    }, [token, currentRole, navigate]);

    return null;
};

export default BrowserNotificationListener;
