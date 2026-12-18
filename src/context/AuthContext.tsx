import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import { getMe, AuthApiError, type AuthUser } from "../services/auth";

interface AuthContextType {
  token: string | null;
  user: AuthUser | null;
  loading: boolean;
  login: (token: string) => Promise<AuthUser>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isCustomer: boolean;
  isSuperAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_KEY = "abc_health_auth_token";
export const BAN_NOTICE_KEY = "account_banned_notice";

const BAN_MESSAGE =
  "Your account has been banned. Please contact support for further assistance.";

const isBannedAccountError = (err: unknown): boolean =>
  err instanceof AuthApiError &&
  err.status === 403 &&
  err.message.toLowerCase().includes("account has been banned");

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_KEY)
  );
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const handleSessionError = useCallback(
    (err: unknown) => {
      if (isBannedAccountError(err)) {
        sessionStorage.setItem(BAN_NOTICE_KEY, BAN_MESSAGE);
      }

      logout();
    },
    [logout]
  );

  const loadUserProfile = useCallback(
    async (authToken: string): Promise<AuthUser> => {
      try {
        const userProfile = await getMe(authToken);
        setUser(userProfile);
        return userProfile;
      } catch (err) {
        console.warn("Unable to verify session:", err);
        handleSessionError(err);
        throw err;
      }
    },
    [handleSessionError]
  );

  // Restore and validate an existing session when the app starts.
  useEffect(() => {
    let isMounted = true;

    const initAuth = async () => {
      const storedToken = localStorage.getItem(TOKEN_KEY);

      if (storedToken) {
        try {
          const userProfile = await getMe(storedToken);

          if (isMounted) {
            setToken(storedToken);
            setUser(userProfile);
          }
        } catch (err) {
          if (isMounted) {
            if (isBannedAccountError(err)) {
              sessionStorage.setItem(BAN_NOTICE_KEY, BAN_MESSAGE);
            }

            localStorage.removeItem(TOKEN_KEY);
            setToken(null);
            setUser(null);
          }
        }
      }

      if (isMounted) {
        setLoading(false);
      }
    };

    void initAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = async (newToken: string): Promise<AuthUser> => {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);

    try {
      const userProfile = await getMe(newToken);
      setUser(userProfile);
      return userProfile;
    } catch (err) {
      if (isBannedAccountError(err)) {
        sessionStorage.setItem(BAN_NOTICE_KEY, BAN_MESSAGE);
      }

      localStorage.removeItem(TOKEN_KEY);
      setToken(null);
      setUser(null);
      throw err;
    }
  };

  const refreshUser = async (): Promise<void> => {
    if (!token) return;
    await loadUserProfile(token);
  };

  // Check Customer/Admin account status every 15 seconds.
  // Super Admin is deliberately excluded from this customer/admin ban polling.
  useEffect(() => {
    if (!token || !user || user.role === "super_admin") {
      return;
    }

    let isChecking = false;

    const verifySession = async () => {
      if (isChecking) return;

      isChecking = true;

      try {
        const userProfile = await getMe(token);
        setUser(userProfile);
      } catch (err) {
        // Only force logout for a confirmed ban or an invalid/expired session.
        // A temporary network/server error should not log the user out.
        if (
          isBannedAccountError(err) ||
          (err instanceof AuthApiError && err.status === 401)
        ) {
          handleSessionError(err);
        } else {
          console.warn("Temporary session verification failure:", err);
        }
      } finally {
        isChecking = false;
      }
    };

    const timer = window.setInterval(() => {
      void verifySession();
    }, 15000);

    return () => window.clearInterval(timer);
  }, [token, user, handleSessionError]);

  const isAuthenticated = Boolean(token && user);
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";
  const isCustomer = user?.role === "customer";
  const isSuperAdmin = user?.role === "super_admin";

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        loading,
        login,
        logout,
        refreshUser,
        isAuthenticated,
        isAdmin,
        isCustomer,
        isSuperAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  return context;
};
