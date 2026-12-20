import api from "./api";
import { resolveMediaUrl } from "../utils/mediaUrl";

const LANDING_CACHE_KEY = "vec_landing_cache_v2";

const normalizeLandingMedia = (data) => {
    if (!data || typeof data !== "object") return data;
    const fixAlumni = (list) =>
        Array.isArray(list)
            ? list.map((a) => ({ ...a, image: resolveMediaUrl(a.image) }))
            : list;
    const fixEvents = (list) =>
        Array.isArray(list)
            ? list.map((ev) => ({
                  ...ev,
                  coverImage: resolveMediaUrl(ev.coverImage),
                  gallery: Array.isArray(ev.gallery)
                      ? ev.gallery.map(resolveMediaUrl)
                      : ev.gallery,
              }))
            : list;
    return {
        ...data,
        heroAlumni: fixAlumni(data.heroAlumni),
        showcaseAlumni: fixAlumni(data.showcaseAlumni),
        events: fixEvents(data.events),
    };
};

export const getCachedLandingData = () => {
    try {
        const raw = localStorage.getItem(LANDING_CACHE_KEY);
        return raw ? normalizeLandingMedia(JSON.parse(raw)) : null;
    } catch {
        return null;
    }
};

/**
 * Fetch all dynamic data for the landing page:
 * - Stats (alumni community, events, departments, years)
 * - Hero card stack alumni
 * - Alumni showcase list
 * - Upcoming events
 */
export const getLandingData = async () => {
    const response = await api.get("/landing");
    const payload = response.data;
    try {
        const rawData = payload?.data || payload;
        const data = normalizeLandingMedia(rawData);
        if (data && typeof data === "object") {
            localStorage.setItem(LANDING_CACHE_KEY, JSON.stringify(data));
        }
        return payload?.data ? { ...payload, data } : data;
    } catch {
        // Ignore storage quota/private mode errors
    }
    return payload;
};

/**
 * Fetch events directly from events collection
 */
export const getUpcomingEvents = async () => {
    const response = await api.get("/event");
    return response.data;
};

export default {
    getLandingData,
    getUpcomingEvents,
};
