import { request } from "./client";

export const getMe = () => request("/session");

export const login = () => request("/session");

export const register = () => request("/session");

export const logout = () =>
  request("/session", { method: "DELETE" });