const SESSION_KEYS = {
    token: "token",
    refreshToken: "refreshToken",
    role: "role",
    user: "user",
};

export const setSession = ({ token, refreshToken, role, user }) => {
    if (token) {
        localStorage.setItem(SESSION_KEYS.token, token);
    }

    if (refreshToken) {
        localStorage.setItem(SESSION_KEYS.refreshToken, refreshToken);
    }

    if (role) {
        localStorage.setItem(SESSION_KEYS.role, role);
    }

    if (user) {
        localStorage.setItem(
            SESSION_KEYS.user,
            JSON.stringify(user)
        );
    }
};

export const getToken = () => {
    return localStorage.getItem(SESSION_KEYS.token) || sessionStorage.getItem(SESSION_KEYS.token);
};

export const getRefreshToken = () => {
    return localStorage.getItem(SESSION_KEYS.refreshToken) || sessionStorage.getItem(SESSION_KEYS.refreshToken);
};

export const getRole = () => {
    return localStorage.getItem(SESSION_KEYS.role) || sessionStorage.getItem(SESSION_KEYS.role);
};

export const getUser = () => {
    const user = localStorage.getItem(SESSION_KEYS.user) || sessionStorage.getItem(SESSION_KEYS.user);

    if (!user) {
        return null;
    }

    try {
        return JSON.parse(user);
    } catch {
        return null;
    }
};

export const clearSession = () => {
    localStorage.removeItem(SESSION_KEYS.token);
    localStorage.removeItem(SESSION_KEYS.refreshToken);
    localStorage.removeItem(SESSION_KEYS.role);
    localStorage.removeItem(SESSION_KEYS.user);
    sessionStorage.removeItem(SESSION_KEYS.token);
    sessionStorage.removeItem(SESSION_KEYS.refreshToken);
    sessionStorage.removeItem(SESSION_KEYS.role);
    sessionStorage.removeItem(SESSION_KEYS.user);
};
