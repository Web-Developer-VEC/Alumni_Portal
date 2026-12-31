import { Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";

export const openOrDownloadUrl = async (url) => {
  if (!url || url === "#") return;
  if (Capacitor.isNativePlatform()) {
    await Browser.open({ url }).catch(() => {
      window.open(url, "_blank", "noopener,noreferrer");
    });
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
};
