"use client";

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import type { User } from "@shared/schema";
import { AUTH_EXPIRED_EVENT, api } from "@/lib/api";
import { toast } from "@/hooks/use-toast";

/** Renew the token once less than this much lifetime is left. */
const RENEW_BELOW_MS = 300 * 24 * 60 * 60 * 1000;

/** Seconds-since-epoch `exp` claim of a JWT, or null if unreadable. */
function tokenExpiry(token: string): number | null {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof payload.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
}

interface AuthContextType {
  user: Omit<User, "password"> | null;
  token: string | null;
  login: (token: string, user: Omit<User, "password">) => void;
  logout: () => void;
  updateUser: (user: Omit<User, "password">) => void;
  isAuthenticated: boolean;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Omit<User, "password"> | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const storedToken = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");
    const exp = storedToken ? tokenExpiry(storedToken) : null;

    if (storedToken && storedUser && (exp === null || exp * 1000 > Date.now())) {
      setToken(storedToken);
      setUser(JSON.parse(storedUser));

      // Sliding session: swap an ageing token (incl. old 7-day ones) for a
      // fresh full-length one. Failure is harmless — the old token still works.
      if (exp !== null && exp * 1000 - Date.now() < RENEW_BELOW_MS) {
        api
          .post<{ token: string }>("/auth/refresh", {})
          .then(({ token: fresh }) => {
            if (fresh && localStorage.getItem("token") === storedToken) {
              localStorage.setItem("token", fresh);
              setToken(fresh);
            }
          })
          .catch(() => {});
      }
    } else if (storedToken) {
      // Already expired: start at the login screen instead of a broken app
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    }
    setIsLoading(false);
  }, []);

  const login = (newToken: string, newUser: Omit<User, "password">) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem("token", newToken);
    localStorage.setItem("user", JSON.stringify(newUser));
  };

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  }, []);

  // Any signed-in request rejected with 401 → sign out with an explanation
  useEffect(() => {
    const onExpired = () => {
      if (!localStorage.getItem("token")) return;
      logout();
      // Slightly later than the failing request's own error toast, so this
      // clearer message is the one left on screen (one toast at a time).
      setTimeout(() => {
        toast({
          title: "Session expired",
          description: "Please log in again to continue.",
          variant: "destructive",
        });
      }, 150);
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, [logout]);

  const updateUser = (updatedUser: Omit<User, "password">) => {
    setUser(updatedUser);
    localStorage.setItem("user", JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        logout,
        updateUser,
        isAuthenticated: !!token,
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
