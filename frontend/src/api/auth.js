import api from "./api";
import { Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import { BACKEND_URL } from "../utils/apiBase";


// ===============================
// LOGIN
// ===============================

export const loginUser = async ({ username, password }) => {
    const response = await api.post("/auth/login", {
        usernameOrEmail: username,
        password: password,
    });

    return response.data;
};


// ===============================
// GOOGLE LOGIN
// ===============================

export const googleSignup = async () => {
    if (Capacitor.isNativePlatform()) {
        await Browser.open({ url: `${BACKEND_URL}/api/auth/google?platform=android` });
        return;
    }
    window.location.href = BACKEND_URL + "/api/auth/google";
};

export const exchangeOAuthCode = async (code) => {
    const isAndroid = Capacitor.isNativePlatform();
    const response = await api.post(
        "/auth/oauth/exchange",
        {
            code,
            ...(isAndroid ? { platform: "android" } : {}),
        },
        isAndroid
            ? { headers: { "X-Client-Platform": "android" } }
            : undefined
    );

    return response.data;
};