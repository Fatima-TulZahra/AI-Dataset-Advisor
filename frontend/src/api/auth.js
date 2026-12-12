import { request } from "./client";

export const getMe = async () => {
    const response = await request("/auth/me");
    return response.user;
};

export const login = async (email, password) => {
    const response = await request("/auth/login", {
        method: "POST",
        body: { email, password },
    });
    return response.user;
};

export const register = async (name, email, password) => {
    const response = await request("/auth/register", {
        method: "POST",
        body: { name, email, password },
    });
    return response.user;
};

export const logout = () =>
    request("/auth/logout", { method: "POST" });
