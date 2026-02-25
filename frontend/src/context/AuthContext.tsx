import { createContext, useContext, useState, useEffect } from "react";
import type { ReactNode } from "react";
import { api } from "../api";

interface User {
    id: string;
    username: string;
    role: "doctor" | "patient" | "company" | "admin";
    is_approved: boolean;
    real_name?: string | null;
    display_name: string;
    age?: number | null;
    diagnosis?: string | null;
}

interface AuthCtx {
    user: User | null;
    loading: boolean;
    login: (username: string, password: string) => Promise<void>;
    register: (username: string, password: string, role: string, realName?: string, displayName?: string) => Promise<void>;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthCtx>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api<User>("/api/auth/me")
            .then(setUser)
            .catch(() => setUser(null))
            .finally(() => setLoading(false));
    }, []);

    const login = async (username: string, password: string) => {
        const u = await api<User>("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ username, password }),
        });
        setUser(u);
    };

    const register = async (username: string, password: string, role: string, realName?: string, displayName?: string) => {
        const u = await api<User>("/api/auth/register", {
            method: "POST",
            body: JSON.stringify({ username, password, role, real_name: realName, display_name: displayName }),
        });
        setUser(u);
    };

    const logout = async () => {
        await api("/api/auth/logout", { method: "POST" });
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, loading, login, register, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
