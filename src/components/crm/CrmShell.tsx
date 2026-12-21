"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Home } from "lucide-react";
import { StudioLogo } from "@/components/brand/StudioLogo";
import type { UserRole } from "@/types/database";

interface CrmShellProps {
  role: UserRole;
  displayName: string;
  accountCode?: string | null;
  children: React.ReactNode;
}

export function CrmShell({
  role,
  displayName,
  accountCode,
  children,
}: CrmShellProps) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleLogout() {
    setSigningOut(true);
    window.dispatchEvent(new Event("bd-crm-logout"));
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      // Proceed to /login even if the network request timed out
    } finally {
      router.push("/login");
      router.refresh();
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-ink-black text-ink-bone">
      <header className="sticky top-0 z-40 border-b border-ink-bone/15 bg-ink-black/95 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <Link
              href="/"
              aria-label="Black Drop Tattoo Art Home"
              className="inline-flex shrink-0 items-center gap-2 border border-ink-bone/20 bg-ink-yellow p-0.5 hover:opacity-90"
            >
              <StudioLogo logoExists size="sm" />
            </Link>
            <Link
              href="/"
              className="hidden sm:inline-flex shrink-0 items-center gap-1.5 border border-ink-bone/20 px-2.5 py-1 font-mono text-xs uppercase tracking-wider text-ink-bone hover:border-ink-yellow hover:text-ink-yellow"
            >
              <Home className="h-3.5 w-3.5" />
              Studio Site
            </Link>
            <div className="min-w-0">
              <p className="truncate font-display text-base font-bold uppercase tracking-wide text-ink-yellow leading-none sm:text-lg">
                Black Drop CRM · {role}
              </p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-ink-muted sm:text-xs">
                {displayName}
                {accountCode ? ` · ${accountCode}` : ""}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/privacy"
              className="hidden sm:inline-block px-2.5 py-1 font-mono text-xs text-ink-muted hover:text-ink-bone"
            >
              Privacy / DPDP
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="inline-flex shrink-0 items-center gap-1.5 border border-ink-bone/20 bg-ink-surface px-2.5 py-1.5 font-mono text-xs uppercase tracking-wider text-ink-bone hover:border-ink-yellow hover:text-ink-yellow disabled:opacity-50 sm:px-3"
            >
              <LogOut className="h-3.5 w-3.5" />
              {signingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl min-w-0 px-4 py-6 sm:px-6 lg:py-8">
        {children}
      </main>
    </div>
  );
}
