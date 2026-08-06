import { useState, type FormEvent } from "react";
import { KeyRound, Loader2, LockKeyhole, Mail, UserRound } from "lucide-react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/components/auth/AuthProvider";

type View = "login" | "forgot";

export default function AuthPage() {
  const auth = useAuth();
  const [view, setView] = useState<View>("login");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  if (auth.loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <Loader2 className="h-9 w-9 animate-spin text-blue-400" />
      </div>
    );
  }

  if (auth.user && !auth.passwordAction) return <Navigate to="/" replace />;

  const isPasswordSetup = Boolean(auth.passwordAction);
  const isInvite = auth.passwordAction?.type === "invite";
  const title = auth.passwordAction?.type === "invite"
    ? "Accept your invitation"
    : auth.passwordAction?.type === "recovery"
      ? "Set a new password"
      : view === "forgot"
        ? "Reset your password"
        : "Sign in to Incident Ops";

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    auth.clearError();
    setNotice("");
    setBusy(true);
    try {
      if (isPasswordSetup) {
        if (password.length < 8) throw new Error("Use at least 8 characters for your password.");
        if (password !== confirmPassword) throw new Error("Passwords do not match.");
        await auth.completePasswordAction(password, isInvite ? fullName : undefined);
      } else if (view === "forgot") {
        await auth.sendRecovery(email);
        setNotice("Check your email for a password reset link.");
      } else {
        await auth.login(email, password);
      }
    } catch (error) {
      if (!(error instanceof Error)) setNotice("Authentication failed. Please try again.");
      else if (!auth.error) setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-700/60 bg-slate-900/80 p-6 shadow-2xl shadow-slate-950/60 sm:p-8">
        <img src="/nectar-icl-logo.svg" alt="Nectar ICL" className="mb-8 h-10 w-auto" />
        <div className="mb-6 flex items-start gap-3">
          <div className="rounded-xl bg-blue-500/15 p-2.5 text-blue-300">
            {isPasswordSetup ? <KeyRound className="h-5 w-5" /> : <LockKeyhole className="h-5 w-5" />}
          </div>
          <div>
            <h1 className="text-xl font-semibold text-white">{title}</h1>
            <p className="mt-1 text-sm text-slate-400">
              {isPasswordSetup
                ? "Choose a password to finish securing your account."
                : view === "forgot"
                  ? "We will send a secure reset link to your invited email."
                  : "Access is limited to invited operations team members."}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isPasswordSetup && (
            <label className="block text-sm text-slate-300">
              Email
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950/70 py-2.5 pl-10 pr-3 text-sm text-white outline-none focus:border-blue-500"
                />
              </div>
            </label>
          )}

          {isInvite && (
            <label className="block text-sm text-slate-300">
              Full name
              <div className="relative mt-1.5">
                <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={80}
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  placeholder="Your full name"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950/70 py-2.5 pl-10 pr-3 text-sm text-white outline-none focus:border-blue-500"
                />
              </div>
            </label>
          )}

          {view === "login" && (
            <label className="block text-sm text-slate-300">
              {isPasswordSetup ? "New password" : "Password"}
              <input
                type="password"
                autoComplete={isPasswordSetup ? "new-password" : "current-password"}
                required
                minLength={isPasswordSetup ? 8 : undefined}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500"
              />
            </label>
          )}

          {isPasswordSetup && (
            <label className="block text-sm text-slate-300">
              Confirm new password
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500"
              />
            </label>
          )}

          {(auth.error || notice) && (
            <div className={`rounded-lg border px-3 py-2 text-sm ${
              notice.startsWith("Check")
                ? "border-green-500/30 bg-green-500/10 text-green-300"
                : "border-red-500/30 bg-red-500/10 text-red-300"
            }`}>
              {auth.error || notice}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {isPasswordSetup ? "Secure account" : view === "forgot" ? "Send reset link" : "Sign in"}
          </button>
        </form>

        {!isPasswordSetup && (
          <button
            type="button"
            onClick={() => {
              auth.clearError();
              setNotice("");
              setView(view === "forgot" ? "login" : "forgot");
            }}
            className="mt-4 w-full text-center text-sm text-slate-400 hover:text-blue-300"
          >
            {view === "forgot" ? "Back to sign in" : "Forgot password?"}
          </button>
        )}
      </div>
    </main>
  );
}
