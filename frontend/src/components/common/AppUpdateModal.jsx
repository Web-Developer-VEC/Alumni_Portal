import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Download, X } from "lucide-react";
import VecLogo from "../../assets/VEC_Logo.png";
import { openOrDownloadUrl } from "../../utils/openExternal";
import styles from "./AppUpdateModal.module.css";

const GITHUB_RELEASE_API =
  "https://api.github.com/repos/Web-Developer-VEC/Alumni_Portal/releases/latest";
const SNOOZE_KEY = "vec_app_update_snooze";
const SNOOZE_DURATION_MS = 24 * 60 * 60 * 1000;

const parseSemver = (raw = "") => {
  const cleaned = String(raw).trim().replace(/^v/i, "").split("-")[0];
  const [maj = 0, min = 0, pat = 0] = cleaned.split(".").map((n) => parseInt(n, 10) || 0);
  return [maj, min, pat];
};

const getUpdateLevel = (currentVer, latestVer) => {
  const [cMaj, cMin, cPat] = parseSemver(currentVer);
  const [lMaj, lMin, lPat] = parseSemver(latestVer);
  if (lMaj > cMaj) return "major";
  if (lMaj === cMaj && lMin > cMin) return "minor";
  if (lMaj === cMaj && lMin === cMin && lPat > cPat) return "patch";
  return null;
};

const formatBytes = (bytes) => {
  if (!bytes || bytes <= 0) return "";
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const isSnoozedFor = (version) => {
  try {
    const raw = localStorage.getItem(SNOOZE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return parsed?.version === version && Number(parsed?.snoozedUntil) > Date.now();
  } catch {
    return false;
  }
};

export default function AppUpdateModal() {
  const [updateInfo, setUpdateInfo] = useState(null);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const currentVersion =
      typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "0.0.0";

    let active = true;
    fetch(GITHUB_RELEASE_API, {
      headers: { Accept: "application/vnd.github+json" },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((release) => {
        if (!active || !release?.tag_name) return;
        const latestVersion = String(release.tag_name).replace(/^v/i, "");
        const level = getUpdateLevel(currentVersion, latestVersion);
        if (!level) return;
        if (level !== "major" && isSnoozedFor(latestVersion)) return;

        const apkAsset = (release.assets || []).find((a) =>
          String(a?.name || "").toLowerCase().endsWith(".apk")
        );
        const downloadUrl = apkAsset?.browser_download_url || release.html_url;
        if (!downloadUrl) return;

        setUpdateInfo({
          currentVersion,
          latestVersion,
          level,
          notes: String(release.body || "").trim() || "Bug fixes and performance improvements.",
          sizeLabel: formatBytes(apkAsset?.size),
          downloadUrl,
        });
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!updateInfo || updateInfo.level === "major") return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") handleLater();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [updateInfo]);

  const handleLater = () => {
    if (!updateInfo || updateInfo.level === "major") return;
    try {
      localStorage.setItem(
        SNOOZE_KEY,
        JSON.stringify({
          version: updateInfo.latestVersion,
          snoozedUntil: Date.now() + SNOOZE_DURATION_MS,
        })
      );
    } catch {}
    setUpdateInfo(null);
  };

  const handleDownload = () => {
    if (!updateInfo?.downloadUrl) return;
    openOrDownloadUrl(updateInfo.downloadUrl);
  };

  if (!updateInfo) return null;

  if (updateInfo.level === "patch") {
    return (
      <div className={styles.bannerWrap} role="status" aria-live="polite">
        <div className={styles.banner}>
          <div className={styles.bannerTop}>
            <div className={styles.bannerLeft}>
              <div className={styles.bannerIcon}>
                <img src={VecLogo} alt="VEC Connect" className={styles.logoImg} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div className={styles.bannerTitle}>
                  <span>Update Ready</span>
                  <span className={styles.bannerTag}>v{updateInfo.latestVersion}</span>
                </div>
                <div className={styles.bannerSub}>
                  {updateInfo.notes}
                  {updateInfo.sizeLabel ? ` (${updateInfo.sizeLabel})` : ""}
                </div>
              </div>
            </div>
            <button
              type="button"
              className={styles.bannerClose}
              onClick={handleLater}
              aria-label="Dismiss update"
            >
              <X size={16} />
            </button>
          </div>
          <div className={styles.bannerActions}>
            <button type="button" className={styles.bannerLaterBtn} onClick={handleLater}>
              Later
            </button>
            <button type="button" className={styles.bannerDownloadBtn} onClick={handleDownload}>
              Download APK
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isMajor = updateInfo.level === "major";

  return (
    <div
      className={styles.overlay}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="app-update-title"
      onClick={() => !isMajor && handleLater()}
    >
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <div className={styles.modalHeaderLeft}>
            <div className={styles.modalIcon}>
              <img src={VecLogo} alt="VEC Connect" className={styles.logoImg} />
            </div>
            <div>
              <span className={styles.eyebrow}>
                {isMajor ? "Required Major Update" : "New App Update Available"}
              </span>
              <h2 id="app-update-title" className={styles.title}>
                VEC Connect v{updateInfo.latestVersion}
              </h2>
            </div>
          </div>
          {!isMajor && (
            <button
              type="button"
              className={styles.closeBtn}
              onClick={handleLater}
              aria-label="Close update dialog"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className={styles.versionRow}>
          <span>
            Installed: <strong>v{updateInfo.currentVersion}</strong>
          </span>
          <span style={{ color: "#800000", fontWeight: 700 }}>→</span>
          <span>
            Latest: <strong className={styles.versionLatest}>v{updateInfo.latestVersion}</strong>
          </span>
        </div>

        <div className={styles.notesBox}>
          <div className={styles.notesHeading}>What&apos;s New</div>
          <div>{updateInfo.notes}</div>
        </div>

        <div className={styles.metaRow}>
          <span>Source: GitHub Releases</span>
          {updateInfo.sizeLabel && <span>APK Size: {updateInfo.sizeLabel}</span>}
        </div>

        <div className={styles.actions}>
          {!isMajor && (
            <button type="button" className={styles.laterBtn} onClick={handleLater}>
              Later
            </button>
          )}
          <button type="button" className={styles.updateBtn} onClick={handleDownload}>
            <Download size={15} />
            <span>Update Now (Download)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
