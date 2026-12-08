import { request } from "./client";
import { USE_MOCK, delay, mockUser, isMockLoggedIn, setMockLoggedIn, notLoggedIn } from "./mock";

export const getMe = () =>
  USE_MOCK ? (isMockLoggedIn() ? delay(mockUser) : Promise.reject(notLoggedIn())) : request("/me");

export const login = ({ email, password }) => {
  if (USE_MOCK) { setMockLoggedIn(true); return delay(mockUser); }
  return request("/auth/login", { method: "POST", body: { email, password } });
};

export const register = ({ name, email, password }) => {
  if (USE_MOCK) { setMockLoggedIn(true); return delay(mockUser); }
  return request("/auth/register", { method: "POST", body: { name, email, password } });
};

export const logout = () => {
  if (USE_MOCK) { setMockLoggedIn(false); return delay({ ok: true }); }
  return request("/auth/logout", { method: "POST" });
};