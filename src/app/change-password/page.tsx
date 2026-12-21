"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

export default function ChangePasswordPage() {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword, confirmPassword }),
      });

      const data = (await res.json()) as {
        error?: string;
        redirectTo?: string;
      };

      if (!res.ok) {
        setError(data.error || "Could not update password.");
        setLoading(false);
        return;
      }

      router.push(data.redirectTo || "/");
      router.refresh();
    } catch {
      setError("Network error while updating password.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh bg-ink-black text-ink-bone flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md border border-ink-bone/15 bg-ink-surface p-6 sm:p-8">
        <span className="inline-block bg-ink-yellow px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-widest text-ink-black">
          First Login Security
        </span>
        <h1 className="mt-4 font-display text-3xl font-extrabold uppercase tracking-tight">
          Set Your Private Password
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Your temporary studio password must be replaced before accessing your account.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="newPassword"
              className="block font-mono text-xs uppercase tracking-wider text-ink-muted"
            >
              New Password (min 8 characters)
            </label>
            <input
              id="newPassword"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1.5 w-full border border-ink-bone/20 bg-ink-black px-3.5 py-2.5 text-base text-ink-bone focus:border-ink-yellow focus:outline-none sm:text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="confirmPassword"
              className="block font-mono text-xs uppercase tracking-wider text-ink-muted"
            >
              Confirm Password
            </label>
            <input
              id="confirmPassword"
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1.5 w-full border border-ink-bone/20 bg-ink-black px-3.5 py-2.5 text-base text-ink-bone focus:border-ink-yellow focus:outline-none sm:text-sm"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-200"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-ink-yellow py-3 font-display text-lg font-bold uppercase tracking-wider text-ink-black hover:bg-ink-yellow-deep disabled:opacity-50"
          >
            {loading ? "Saving..." : "Update Password & Continue"}
          </button>
        </form>
      </div>
    </div>
  );
}
