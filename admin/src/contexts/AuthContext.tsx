import React, { createContext, useContext, useState, useEffect } from "react";
import { AdminUser } from "@/types";
import api from "@/utils/api";

interface AuthContextType {
  user: AdminUser | null;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Force demo mode (no backend) for admin panel preview
  const DEMO_MODE =
    (import.meta as any).env?.VITE_ADMIN_DEMO_MODE === "true" ||
    (import.meta as any).env?.VITE_DEMO_MODE === "true" ||
    true; // default enabled so no API is used

  useEffect(() => {
    // Load persisted admin session using API utils
    const token = api.utils.getAdminAuthToken();
    const stored = api.utils.getAdminUser();

    if (token && stored && stored.role === "admin") {
      const displayName =
        stored.fullName ||
        stored.name ||
        `${stored.firstName || ""} ${stored.lastName || ""}`.trim();
      const adminUser: AdminUser = {
        id: stored.id || stored._id,
        email: stored.email,
        name: displayName,
        role: "admin",
        token,
      };
      setUser(adminUser);
    } else {
      api.auth.logout();
    }

    setLoading(false);
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    if (DEMO_MODE) {
      // Only allow specified demo credentials to succeed
      const demoEmail = "admin@gmail.com";
      const demoPassword = "sirik123";
      if (email === demoEmail && password === demoPassword) {
        const token = "demo-token";
        const demoUserRaw: any = {
          _id: "demo-admin",
          email: demoEmail,
          firstName: "Sirik",
          lastName: "Admin",
          role: "admin",
        };
        // Persist like real login
        api.utils.setAdminAuthToken(token);
        api.utils.setAdminUser(demoUserRaw);
        const adminUser: AdminUser = {
          id: "demo-admin",
          email: demoEmail,
          name: "Sirik Admin",
          role: "admin",
          token,
        };
        setUser(adminUser);
        return true;
      }
      return false;
    }

    try {
      const res: any = await api.auth.login({ email, password });
      if (
        !res ||
        !res.success ||
        !res.data ||
        !res.data.user ||
        !res.data.token
      )
        return false;

      const { user: u, token } = res.data;
      if (u.role !== "admin") {
        api.auth.logout();
        return false;
      }

      const displayName =
        u.fullName ||
        `${u.firstName || ""} ${u.lastName || ""}`.trim() ||
        u.email;
      const adminUser: AdminUser = {
        id: u.id || u._id,
        email: u.email,
        name: displayName,
        role: "admin",
        token,
      };
      setUser(adminUser);
      return true;
    } catch (error) {
      console.error("Login error:", error);
      return false;
    }
  };

  const logout = () => {
    api.auth.logout();
    setUser(null);
  };

  const value: AuthContextType = {
    user,
    login,
    logout,
    loading,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
