import api from "./api";

const LANDING_CACHE_KEY = "vec_landing_cache_v2";

export const getCachedLandingData = () => {
    try {
        const raw = localStorage.getItem(LANDING_CACHE_KEY);
        return raw ? JSON.parse(raw) : null;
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
        const data = payload?.data || payload;
        if (data && typeof data === "object") {
            localStorage.setItem(LANDING_CACHE_KEY, JSON.stringify(data));
        }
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
