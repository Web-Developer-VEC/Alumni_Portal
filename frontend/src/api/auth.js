import api from "./api";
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

export const googleSignup = () => {
    window.location.href = BACKEND_URL + "/api/auth/google";
};