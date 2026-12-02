import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  preferences?: {
    timezone: string;
    notifications: { habits: boolean; goals: boolean; planner: boolean };
  };
};

type AuthResponse = { success: boolean; user?: AuthUser; message?: string };
type AuthStatus = "loading" | "authenticated" | "unauthenticated";
type AuthContextValue = {
  user: AuthUser | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  updateUser: (user: AuthUser) => void;
  logout: () => Promise<void>;
  expireSession: () => void;
};

export class AuthApiError extends Error {}

const AuthContext = createContext<AuthContextValue | null>(null);
const authUrl = `${import.meta.env.VITE_API_URL ?? ""}/api/auth`;

function isAuthUser(value: unknown): value is AuthUser {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  const preferences = candidate.preferences;
  const validPreferences = preferences === undefined || (typeof preferences === "object" && preferences !== null
    && typeof (preferences as Record<string, unknown>).timezone === "string"
    && typeof (preferences as Record<string, unknown>).notifications === "object"
    && (preferences as Record<string, unknown>).notifications !== null);
  return validPreferences && typeof candidate.id === "string"
    && typeof candidate.name === "string"
    && typeof candidate.email === "string"
    && typeof candidate.createdAt === "string";
}

async function request(path: string, method: "GET" | "POST", body?: Record<string, string>) {
  let response: Response;
  try {
    response = await fetch(`${authUrl}${path}`, {
      method,
      credentials: "include",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new AuthApiError("Unable to reach the LifeOS server. Please try again.");
  }

  let payload: AuthResponse = { success: false };
  try {
    payload = await response.json() as AuthResponse;
  } catch {
    if (response.ok) throw new AuthApiError("The server returned an unexpected response.");
  }

  if (!response.ok || !payload.success) {
    throw new AuthApiError(payload.message ?? "Authentication failed. Please try again.");
  }
  return payload;
}

function responseUser(payload: AuthResponse) {
  if (!isAuthUser(payload.user)) throw new AuthApiError("The server returned an invalid user response.");
  return payload.user;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  useEffect(() => {
    let active = true;
    request("/me", "GET")
      .then((payload) => {
        if (!active) return;
        setUser(responseUser(payload));
        setStatus("authenticated");
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
        setStatus("unauthenticated");
      });
    return () => { active = false; };
  }, []);

  const updateUser = useCallback((updatedUser: AuthUser) => {
    setUser(updatedUser);
    setStatus("authenticated");
  }, []);

  const expireSession = useCallback(() => {
    setUser(null);
    setStatus("unauthenticated");
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    status,
    async login(email, password) {
      const payload = await request("/login", "POST", { email, password });
      setUser(responseUser(payload));
      setStatus("authenticated");
    },
    async register(name, email, password) {
      const payload = await request("/register", "POST", { name, email, password });
      setUser(responseUser(payload));
      setStatus("authenticated");
    },
    updateUser,
    async logout() {
      await request("/logout", "POST");
      setUser(null);
      setStatus("unauthenticated");
    },
    expireSession,
  }), [user, status, updateUser, expireSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
