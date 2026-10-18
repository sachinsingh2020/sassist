"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { getAuthenticatedUser, switchActiveUser, logoutUser } from "@/actions/auth";

interface AuthContextType {
  user: any | null;
  employee: any | null;
  permissions: any | null;
  isLoading: boolean;
  canWrite: (moduleKey: string) => boolean;
  isVisible: (moduleKey: string) => boolean;
  isSuperAdmin: boolean;
  refreshAuth: () => Promise<void>;
  switchUser: (userId: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  employee: null,
  permissions: null,
  isLoading: true,
  canWrite: () => true,
  isVisible: () => true,
  isSuperAdmin: true,
  refreshAuth: async () => {},
  switchUser: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [employee, setEmployee] = useState<any | null>(null);
  const [permissions, setPermissions] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadAuth = async () => {
    try {
      const data = await getAuthenticatedUser();
      setUser(data.user);
      setEmployee(data.employee);
      setPermissions(data.permissions);
    } catch (e) {
      console.error("Error loading auth session:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAuth();
  }, []);

  const isSuperAdmin = user?.role === "SUPER_ADMIN" || permissions?.isSuperAdmin === true;

  const isVisible = (moduleKey: string): boolean => {
    if (isSuperAdmin) return true;
    if (!permissions?.modules) return true;
    const mod = permissions.modules[moduleKey];
    if (!mod) return true;
    return mod.visible !== false;
  };

  const canWrite = (moduleKey: string): boolean => {
    if (isSuperAdmin) return true;
    if (!permissions?.modules) return true;
    const mod = permissions.modules[moduleKey];
    if (!mod) return true;
    return mod.access !== "READ_ONLY";
  };

  const switchUser = async (userId: string) => {
    setIsLoading(true);
    await switchActiveUser(userId);
    await loadAuth();
    window.location.reload();
  };

  const logout = async () => {
    setIsLoading(true);
    await logoutUser();
    window.location.href = "/login";
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        employee,
        permissions,
        isLoading,
        canWrite,
        isVisible,
        isSuperAdmin,
        refreshAuth: loadAuth,
        switchUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
