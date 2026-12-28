export const RELEASES_PAGE_URL =
  "https://github.com/Web-Developer-VEC/Alumni_Portal/releases/latest";

const GITHUB_RELEASE_API =
  "https://api.github.com/repos/Web-Developer-VEC/Alumni_Portal/releases/latest";

let cachedReleasePromise = null;

export const fetchLatestApkInfo = () => {
  if (cachedReleasePromise) return cachedReleasePromise;

  cachedReleasePromise = fetch(GITHUB_RELEASE_API, {
    headers: { Accept: "application/vnd.github+json" },
  })
    .then((res) => (res.ok ? res.json() : null))
    .then((release) => {
      if (!release) return { version: "", url: RELEASES_PAGE_URL };
      const apkAsset = (release.assets || []).find((a) =>
        String(a?.name || "").toLowerCase().endsWith(".apk")
      );
      return {
        version: release.tag_name ? String(release.tag_name) : "",
        url: apkAsset?.browser_download_url || release.html_url || RELEASES_PAGE_URL,
      };
    })
    .catch(() => ({ version: "", url: RELEASES_PAGE_URL }));

  return cachedReleasePromise;
};

export const openApkDownload = async () => {
  const info = await fetchLatestApkInfo();
  window.open(info.url || RELEASES_PAGE_URL, "_blank", "noopener,noreferrer");
};
