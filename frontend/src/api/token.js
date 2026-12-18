export const setToken = (token) => {
    localStorage.setItem("token", token);
};

export const getToken = () => {
    return localStorage.getItem("token") || sessionStorage.getItem("token");
};

export const removeToken = () => {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
};
