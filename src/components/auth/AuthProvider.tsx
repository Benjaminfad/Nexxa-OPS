import {
  acceptInvite,
  getUser,
  handleAuthCallback,
  login as identityLogin,
  logout as identityLogout,
  onAuthChange,
  requestPasswordRecovery,
  updateUser,
  type User,
} from "@netlify/identity";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getEffectiveRole, roleCanRespond, type AppRole } from "@/lib/roles";
import { getUserDisplayName } from "@/lib/user";

type PasswordAction = { type: "invite"; token: string } | { type: "recovery" } | null;

interface AuthContextValue {
  user: User | null;
  role: AppRole;
  loading: boolean;
  error: string;
  displayName: string;
  passwordAction: PasswordAction;
  canRespond: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  sendRecovery: (email: string) => Promise<void>;
  completePasswordAction: (password: string, fullName?: string) => Promise<void>;
  updateDisplayName: (fullName: string) => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Authentication failed. Please try again.";
}

function cleanDisplayName(value: string) {
  const name = value.trim().replace(/\s+/g, " ").slice(0, 80);
  if (name.length < 2) throw new Error("Enter your full name.");
  return name;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [passwordAction, setPasswordAction] = useState<PasswordAction>(null);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthChange((_event, nextUser) => {
      if (active) setUser(nextUser);
    });

    async function initialize() {
      try {
        const callback = await handleAuthCallback();
        if (!active) return;
        if (callback?.type === "invite" && callback.token) {
          setPasswordAction({ type: "invite", token: callback.token });
          setUser(null);
        } else if (callback?.type === "recovery") {
          setPasswordAction({ type: "recovery" });
          setUser(callback.user);
        } else {
          setUser(callback?.user || await getUser());
        }
      } catch (nextError) {
        if (active) setError(errorMessage(nextError));
      } finally {
        if (active) setLoading(false);
      }
    }

    void initialize();
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const role = getEffectiveRole(user?.roles, user?.role);
  const displayName = getUserDisplayName(user);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    role,
    loading,
    error,
    displayName,
    passwordAction,
    canRespond: roleCanRespond(role),
    isAdmin: role === "admin",
    async login(email, password) {
      setError("");
      try {
        setUser(await identityLogin(email.trim(), password));
      } catch (nextError) {
        setError(errorMessage(nextError));
        throw nextError;
      }
    },
    async logout() {
      setError("");
      try {
        await identityLogout();
      } finally {
        setUser(null);
        setPasswordAction(null);
      }
    },
    async sendRecovery(email) {
      setError("");
      try {
        await requestPasswordRecovery(email.trim());
      } catch (nextError) {
        setError(errorMessage(nextError));
        throw nextError;
      }
    },
    async completePasswordAction(password, fullName) {
      setError("");
      try {
        let nextUser: User;
        if (passwordAction?.type === "invite") {
          const name = cleanDisplayName(fullName || "");
          const acceptedUser = await acceptInvite(passwordAction.token, password);
          nextUser = await updateUser({
            data: { ...(acceptedUser.userMetadata || {}), full_name: name },
          });
        } else {
          nextUser = await updateUser({ password });
        }
        setUser(nextUser);
        setPasswordAction(null);
      } catch (nextError) {
        setError(errorMessage(nextError));
        throw nextError;
      }
    },
    async updateDisplayName(fullName) {
      setError("");
      try {
        const name = cleanDisplayName(fullName);
        const nextUser = await updateUser({
          data: { ...(user?.userMetadata || {}), full_name: name },
        });
        setUser(nextUser);
      } catch (nextError) {
        setError(errorMessage(nextError));
        throw nextError;
      }
    },
    clearError: () => setError(""),
  }), [user, role, loading, error, passwordAction]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
