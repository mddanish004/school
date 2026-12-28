"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth/client";

export default function SignInPage() {
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError("Enter your email and password.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const result =
        mode === "sign-in"
          ? await authClient.signIn.email({ email: email.trim(), password })
          : await authClient.signUp.email({
              name: name.trim() || email.trim().split("@")[0],
              email: email.trim(),
              password,
            });
      if (result.error) {
        setError(result.error.message || "Authentication failed.");
        return;
      }
      window.location.assign("/a/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--ui-bg)] px-4 py-10 text-slate-900">
      <div className="w-full max-w-[400px]">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.svg"
            alt="Kilkari The Education Point logo"
            className="h-16 w-16 rounded-xl object-contain"
          />
          <div>
            <div className="text-lg font-bold tracking-tight text-slate-900">
              Kilkari The Education Point
            </div>
            <p className="mt-1 text-sm text-slate-500">
              School administration and financial overview.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-[0_1px_2px_rgba(16,24,40,.04),0_12px_32px_rgba(16,24,40,.06)]">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            {mode === "sign-in" ? "Welcome back" : "Create your account"}
          </h1>
          <p className="mt-1 mb-6 text-sm text-slate-500">
            {mode === "sign-in"
              ? "Sign in to your account to continue."
              : "Sign up with your email to get started."}
          </p>

          {error && (
            <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={submit} className="flex flex-col gap-4">
            {mode === "sign-up" && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="signin-name" className="text-sm font-medium text-slate-700">
                  Name
                </label>
                <input
                  id="signin-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="ui-input"
                />
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="signin-email" className="text-sm font-medium text-slate-700">
                Email
              </label>
              <input
                id="signin-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="ui-input"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="signin-password" className="text-sm font-medium text-slate-700">
                Password
              </label>
              <input
                id="signin-password"
                type="password"
                autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="ui-input"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="ui-btn ui-btn-primary ui-btn-block mt-1 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading
                ? mode === "sign-in"
                  ? "Signing in..."
                  : "Creating account..."
                : mode === "sign-in"
                  ? "Sign in"
                  : "Create account"}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-600">
            {mode === "sign-in" ? "New here? " : "Already have an account? "}
            <button
              type="button"
              onClick={() => {
                setMode(mode === "sign-in" ? "sign-up" : "sign-in");
                setError("");
              }}
              className="font-medium text-[var(--ui-primary)] hover:underline"
            >
              {mode === "sign-in" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          Kilkari The Education Point · School Management
        </p>
      </div>
    </div>
  );
}
