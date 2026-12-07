import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api";

export type Bootstrap = {
  user: any;
  roleLabel: string;
  permissions: string[];
  school: any;
  academicYears: any[];
  gradeLevels: any[];
  classes: any[];
  subjects: any[];
  teachers: any[];
  students: any[];
  children: any[];
  schools: any[];
  plans: any[];
  subscription: any;
  unread: number;
};

type AuthValue = {
  data: Bootstrap | null;
  user: any | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  can: (permission: string) => boolean;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Bootstrap | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const payload = await api<Bootstrap>("/bootstrap");
      setData(payload);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(
    async (username: string, password: string) => {
      await api("/auth/login", { method: "POST", body: { username, password } });
      await refresh();
    },
    [refresh],
  );

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      setData(null);
    }
  }, []);

  const can = useCallback(
    (permission: string) => Boolean(data?.permissions?.includes(permission)),
    [data],
  );

  return (
    <AuthContext.Provider
      value={{ data, user: data?.user ?? null, loading, login, logout, refresh, can }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
