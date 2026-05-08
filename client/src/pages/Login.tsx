import {
  getLoginUrl,
  isLocalAuthMode,
  isLocalSelfSignupEnabled,
  resolveRoleHomePath,
} from "@/const";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Building2 } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";

type AuthResponse = {
  success?: boolean;
  error?: string;
  requiresPasswordChange?: boolean;
  user?: {
    role?: string | null;
  };
};

async function postAuth(path: string, payload: Record<string, string>) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  const body = (await response.json().catch(() => ({}))) as AuthResponse;
  if (!response.ok) {
    throw new Error(body.error || "Authentication failed");
  }
  return body;
}

export default function Login() {
  const [, navigate] = useLocation();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<
    "login" | "signup" | "changePassword" | null
  >(null);
  const localMode = useMemo(() => isLocalAuthMode(), []);
  const localSelfSignupEnabled = useMemo(() => isLocalSelfSignupEnabled(), []);

  useEffect(() => {
    if (!localMode) {
      window.location.href = getLoginUrl();
    }
  }, [localMode]);

  if (!localMode) return null;

  const normalizedEmail = email.trim().toLowerCase();

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setInfo(null);
    setPendingAction("login");

    try {
      const authResponse = await postAuth("/api/auth/local/login", {
        email: normalizedEmail,
        password,
      });
      navigate(resolveRoleHomePath(authResponse.user?.role));
    } catch (authError) {
      const message =
        authError instanceof Error ? authError.message : "Login failed";
      setError(message);
    } finally {
      setPendingAction(null);
    }
  };

  const handleSignup = async () => {
    setError(null);
    setInfo(null);
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setPendingAction("signup");

    try {
      const authResponse = await postAuth("/api/auth/local/signup", {
        email: normalizedEmail,
        name: name.trim(),
        password,
      });
      navigate(resolveRoleHomePath(authResponse.user?.role));
    } catch (authError) {
      const message =
        authError instanceof Error ? authError.message : "Signup failed";
      setError(message);
    } finally {
      setPendingAction(null);
    }
  };

  const handleChangePassword = async () => {
    setError(null);
    setInfo(null);

    if (newPassword !== confirmNewPassword) {
      setError("New passwords do not match.");
      return;
    }

    setPendingAction("changePassword");
    try {
      await postAuth("/api/auth/local/change-password", {
        email: normalizedEmail,
        currentPassword: password,
        newPassword,
      });
      setInfo(
        "Password changed successfully. You can now sign in with your new password."
      );
      setPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
    } catch (authError) {
      const message =
        authError instanceof Error ? authError.message : "Password change failed";
      setError(message);
    } finally {
      setPendingAction(null);
    }
  };

  const disabled = pendingAction !== null;
  const loginDisabled = disabled || !normalizedEmail || !password;
  const signupDisabled =
    disabled ||
    !normalizedEmail ||
    !name.trim() ||
    !password ||
    !confirmPassword;
  const changePasswordDisabled =
    disabled ||
    !normalizedEmail ||
    !password ||
    !newPassword ||
    !confirmNewPassword;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-card border border-border rounded-2xl p-6 space-y-6 shadow-sm">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-xl bg-primary flex items-center justify-center mx-auto">
            <Building2 className="w-7 h-7 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Nyeri County HRMS</h1>
          <p className="text-sm text-muted-foreground">
            {localSelfSignupEnabled
              ? "Local auth mode enabled. Sign in, create an account, or reset a temporary password."
              : "Local auth mode enabled. Sign in using credentials issued by HR/Admin."}
          </p>
        </div>

        <form className="space-y-4" onSubmit={handleLogin}>
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground" htmlFor="email">
              Email
            </label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </div>

          {localSelfSignupEnabled ? (
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground" htmlFor="name">
                Name (required for signup)
              </label>
              <Input
                id="name"
                type="text"
                autoComplete="name"
                placeholder="Full name"
                value={name}
                onChange={e => setName(e.target.value)}
              />
            </div>
          ) : null}

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground" htmlFor="password">
              Password
            </label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>

          {localSelfSignupEnabled ? (
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground" htmlFor="confirmPassword">
                Confirm Password (for signup)
              </label>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                minLength={8}
              />
            </div>
          ) : null}

          <div className="rounded-lg border border-border p-3 space-y-3">
            <p className="text-xs font-semibold text-foreground">
              First login with temporary password?
            </p>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground" htmlFor="newPassword">
                New Password
              </label>
              <Input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                placeholder="New password"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                minLength={8}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground" htmlFor="confirmNewPassword">
                Confirm New Password
              </label>
              <Input
                id="confirmNewPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Re-enter new password"
                value={confirmNewPassword}
                onChange={e => setConfirmNewPassword(e.target.value)}
                minLength={8}
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              disabled={changePasswordDisabled}
              onClick={handleChangePassword}
              className="w-full"
            >
              {pendingAction === "changePassword"
                ? "Updating Password..."
                : "Change Temporary Password"}
            </Button>
          </div>

          {error ? (
            <div className="text-sm rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-destructive">
              {error}
            </div>
          ) : null}

          {info ? (
            <div className="text-sm rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-emerald-800">
              {info}
            </div>
          ) : null}

          <div className={`grid grid-cols-1 ${localSelfSignupEnabled ? "sm:grid-cols-2" : ""} gap-3`}>
            <Button type="submit" disabled={loginDisabled} className="w-full">
              {pendingAction === "login" ? "Signing In..." : "Sign In"}
            </Button>
            {localSelfSignupEnabled ? (
              <Button
                type="button"
                variant="outline"
                disabled={signupDisabled}
                onClick={handleSignup}
                className="w-full"
              >
                {pendingAction === "signup" ? "Creating..." : "Create Account"}
              </Button>
            ) : null}
          </div>
        </form>
      </div>
    </div>
  );
}
