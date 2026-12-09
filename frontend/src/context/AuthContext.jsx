// import { createContext, useCallback, useContext, useEffect, useState } from "react";
// import * as authApi from "../api/auth";

// const AuthContext = createContext(null);

// export function AuthProvider({ children }) {
//   const [user, setUser] = useState(null);
//   const [loading, setLoading] = useState(true);

//   const refresh = useCallback(async () => {
//     try {
//       setUser(await authApi.getMe());
//     } catch {
//       setUser(null);
//     } finally {
//       setLoading(false);
//     }
//   }, []);

//   useEffect(() => {
//     refresh();
//   }, [refresh]);

//   const login = async (email, password) => setUser(await authApi.login({ email, password }));
//   const signup = async (name, email, password) => setUser(await authApi.register({ name, email, password }));
//   const logout = async () => {
//     await authApi.logout();
//     setUser(null);
//   };

//   return <AuthContext.Provider value={{ user, loading, login, signup, logout, refresh }}>{children}</AuthContext.Provider>;
// }

// export const useAuth = () => useContext(AuthContext);

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import * as authApi from "../api/auth";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const session = await authApi.getMe();
      setUser(session);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = async () => {
    const session = await authApi.login();
    setUser(session);
  };

  const signup = async () => {
    const session = await authApi.register();
    setUser(session);
  };

  const logout = async () => {
    await authApi.logout();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, signup, logout, refresh }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
