import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@/components/auth/AuthProvider";
import AuthPage from "@/components/auth/AuthPage";
import type { ReactNode } from "react";

export default function RequireAuth() {
  const { user, loading, passwordAction } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  if (!user || passwordAction) return <AuthPage />;
  return <Outlet />;
}

export function RequireResponder({ children }: { children: ReactNode }) {
  const { canRespond } = useAuth();
  return canRespond ? children : <Navigate to="/incidents" replace />;
}
