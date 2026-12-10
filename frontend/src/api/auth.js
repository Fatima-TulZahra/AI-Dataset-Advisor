
///////  Merge
import { request } from "./client";

import {
  USE_MOCK,
  delay,
  mockUser,
  isMockLoggedIn,
  setMockLoggedIn,
  notLoggedIn,
} from "./mock";

// Get the current session or user.
export const getMe = () => {
  if (USE_MOCK) {
    return isMockLoggedIn()
      ? delay(mockUser)
      : Promise.reject(notLoggedIn());
  }

  return request("/session");
};

// Login using the existing session-based backend.
export const login = ({ email, password }) => {
  if (USE_MOCK) {
    setMockLoggedIn(true);
    return delay(mockUser);
  }

  return request("/session");
};

// Register using the existing session-based backend.
export const register = ({ name, email, password }) => {
  if (USE_MOCK) {
    setMockLoggedIn(true);
    return delay(mockUser);
  }

  return request("/session");
};

// Logout and clear the current session.
export const logout = () => {
  if (USE_MOCK) {
    setMockLoggedIn(false);
    return delay({ ok: true });
  }

  return request("/session", { method: "DELETE" });
};
