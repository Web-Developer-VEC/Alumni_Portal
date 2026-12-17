import React, { useEffect, useRef, useState } from "react";
import { RefreshCw, Home, WifiOff, Wifi } from "lucide-react";
import offlineVideo from "../../assets/offline-video.mp4";
import styles from "./OfflinePage.module.css";

const OfflinePage = () => {
    const [isOnline, setIsOnline] = useState(() =>
        typeof navigator !== "undefined" ? navigator.onLine : true
    );
    const [statusMessage, setStatusMessage] = useState("");
    const [justReconnected, setJustReconnected] = useState(false);

    const videoRef = useRef(null);
    const hasReloadedRef = useRef(false);

    useEffect(() => {
        let reconnectTimer = null;

        const handleOnline = () => {
            setIsOnline(true);
            setJustReconnected(true);
            setStatusMessage("Connection restored! Returning to the portal...");

            if (!hasReloadedRef.current) {
                hasReloadedRef.current = true;
                reconnectTimer = window.setTimeout(() => {
                    window.location.reload();
                }, 1400);
            }
        };

        const handleOffline = () => {
            hasReloadedRef.current = false;
            setJustReconnected(false);
            setIsOnline(false);
            setStatusMessage("");
        };

        window.addEventListener("online", handleOnline);
        window.addEventListener("offline", handleOffline);

        return () => {
            window.removeEventListener("online", handleOnline);
            window.removeEventListener("offline", handleOffline);
            if (reconnectTimer) {
                window.clearTimeout(reconnectTimer);
            }
        };
    }, []);

    // Ensure video is always muted and plays cleanly when offline overlay mounts
    useEffect(() => {
        if (isOnline && !justReconnected) return;
        const vid = videoRef.current;
        if (vid) {
            vid.muted = true;
            vid.volume = 0;
            vid.play().catch(() => {});
        }
    }, [isOnline, justReconnected]);

    if (isOnline && !justReconnected) {
        return null;
    }

    const handleTryAgain = () => {
        if (navigator.onLine) {
            setStatusMessage("Connection restored! Reloading...");
            setJustReconnected(true);
            setIsOnline(true);
            if (!hasReloadedRef.current) {
                hasReloadedRef.current = true;
                window.setTimeout(() => {
                    window.location.reload();
                }, 600);
            }
        } else {
            setStatusMessage(
                "Still offline. Please check your internet connection."
            );
        }
    };

    const handleBackHome = () => {
        window.location.assign("/");
    };

    return (
        <div
            className={styles.overlay}
            role="alert"
            aria-live="assertive"
            aria-label="Offline connection screen"
        >
            <video
                ref={videoRef}
                className={styles.bgVideo}
                src={offlineVideo}
                autoPlay
                loop
                muted
                playsInline
                preload="auto"
                aria-hidden="true"
            />
            <div className={styles.videoScrim} aria-hidden="true" />

            <main className={styles.centerContent}>
                <div
                    className={`${styles.statusPill} ${
                        justReconnected ? styles.statusOnline : ""
                    }`}
                >
                    {justReconnected ? (
                        <Wifi size={14} />
                    ) : (
                        <WifiOff size={14} />
                    )}
                    <span>
                        {justReconnected
                            ? "Connection restored"
                            : "You're currently offline"}
                    </span>
                </div>

                <h1 className={styles.heading}>
                    This page has gone offline
                </h1>

                <p className={styles.description}>
                    Please check your internet connection and try again to
                    continue using the Alumni Portal.
                </p>

                {statusMessage && (
                    <p
                        className={`${styles.feedbackMsg} ${
                            justReconnected ? styles.feedbackSuccess : ""
                        }`}
                    >
                        {statusMessage}
                    </p>
                )}

                <div className={styles.actions}>
                    <button
                        type="button"
                        className={styles.primaryBtn}
                        onClick={handleTryAgain}
                    >
                        <RefreshCw size={16} />
                        <span>Try Again</span>
                    </button>

                    <button
                        type="button"
                        className={styles.secondaryBtn}
                        onClick={handleBackHome}
                    >
                        <Home size={16} />
                        <span>Back to Home</span>
                    </button>
                </div>
            </main>
        </div>
    );
};

export default OfflinePage;
