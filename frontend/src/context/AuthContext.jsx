
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import * as authApi from "../api/auth";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    const refresh = useCallback(async () => {
        try {
            const authenticatedUser = await authApi.getMe();
            setUser(authenticatedUser);
        } catch {
            setUser(null);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        refresh();
    }, [refresh]);

    const login = async (email, password) => {
        const authenticatedUser = await authApi.login(email, password);
        setUser(authenticatedUser);
        return authenticatedUser;
    };

    const signup = async (name, email, password) => {
        const authenticatedUser = await authApi.register(name, email, password);
        setUser(authenticatedUser);
        return authenticatedUser;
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
