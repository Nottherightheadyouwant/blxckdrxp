"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });

      const data = (await res.json()) as {
        error?: string;
        redirectTo?: string;
      };

      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        setLoading(false);
        return;
      }

      router.push(data.redirectTo || "/");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh bg-ink-black text-ink-bone flex flex-col justify-between px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-ink-muted hover:text-ink-yellow"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Black Drop
        </Link>

        <div className="mt-8 border border-ink-bone/15 bg-ink-surface p-6 sm:p-8">
          <div className="inline-flex items-center gap-2 bg-ink-yellow px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-widest text-ink-black">
            <Lock className="h-3 w-3" />
            Portal Sign In
          </div>

          <h1 className="mt-4 font-display text-4xl font-extrabold uppercase tracking-tight text-ink-bone">
            Account Access
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Sign in with your Customer ID (<span className="font-mono text-ink-bone">BD-C-00001</span>),
            Artist ID (<span className="font-mono text-ink-bone">BD-A-01</span>), or registered email.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="identifier"
                className="block font-mono text-xs uppercase tracking-wider text-ink-muted"
              >
                ID or Email
              </label>
              <input
                id="identifier"
                type="text"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="BD-C-00001 or name@example.com"
                className="mt-1.5 w-full border border-ink-bone/20 bg-ink-black px-3.5 py-2.5 text-base text-ink-bone placeholder:text-ink-muted/60 focus:border-ink-yellow focus:outline-none sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block font-mono text-xs uppercase tracking-wider text-ink-muted"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full border border-ink-bone/20 bg-ink-black px-3.5 py-2.5 text-base text-ink-bone placeholder:text-ink-muted/60 focus:border-ink-yellow focus:outline-none sm:text-sm"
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
              className="w-full bg-ink-yellow py-3 font-display text-lg font-bold uppercase tracking-wider text-ink-black transition hover:bg-ink-yellow-deep disabled:opacity-50"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <div className="mt-6 border-t border-ink-bone/15 pt-4 text-xs text-ink-muted space-y-1.5">
            <p>
              First-time visitor?{" "}
              <Link href="/book" className="text-ink-yellow underline underline-offset-4">
                Create your account while booking
              </Link>
              .
            </p>
            <p>
              Walk-in client? Sign in using the temporary password provided by the studio;
              you will be asked to set a private password immediately.
            </p>
          </div>
        </div>
      </div>

      <footer className="mx-auto mt-8 w-full max-w-md text-center font-mono text-[11px] text-ink-muted">
        <Link href="/privacy" className="hover:text-ink-bone underline underline-offset-2">
          Privacy Policy &amp; DPDP Rights
        </Link>
      </footer>
    </div>
  );
}
