"use client";

import React from "react";
import { RefreshCw } from "lucide-react";
import { formatIstTime } from "@/lib/time/ist";

interface LiveSyncBarProps {
  realtimeStatus: "connecting" | "live" | "polling";
  lastSyncedAt: string;
  isSyncing: boolean;
  onSyncNow: () => void;
  liveNotice?: string | null;
  onDismissNotice?: () => void;
}

export function LiveSyncBar({
  realtimeStatus,
  lastSyncedAt,
  isSyncing,
  onSyncNow,
  liveNotice,
  onDismissNotice,
}: LiveSyncBarProps) {
  const statusLabel =
    realtimeStatus === "live"
      ? "Live Stream"
      : realtimeStatus === "connecting"
        ? "Connecting Live..."
        : "Auto-Sync (4s)";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 border border-ink-bone/15 bg-ink-surface/80 px-3.5 py-2 font-mono text-[11px] uppercase tracking-wider">
        <div className="flex items-center gap-2 text-ink-bone">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              realtimeStatus === "live"
                ? "bg-emerald-400 animate-pulse"
                : "bg-ink-yellow animate-pulse"
            }`}
            aria-hidden="true"
          />
          <span className="text-ink-yellow">{statusLabel}</span>
          <span className="text-ink-muted">
            · Synced {formatIstTime(lastSyncedAt)} IST
          </span>
        </div>

        <button
          type="button"
          onClick={onSyncNow}
          disabled={isSyncing}
          className="inline-flex items-center gap-1.5 border border-ink-bone/25 px-2.5 py-1 text-[10px] text-ink-bone hover:border-ink-yellow hover:text-ink-yellow disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3 w-3 ${isSyncing ? "animate-spin" : ""}`}
          />
          {isSyncing ? "Syncing..." : "Sync Now"}
        </button>
      </div>

      {liveNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 border border-ink-yellow/60 bg-ink-yellow/15 px-4 py-2.5 font-mono text-xs text-ink-yellow"
        >
          <span>{liveNotice}</span>
          {onDismissNotice && (
            <button
              type="button"
              onClick={onDismissNotice}
              className="border border-ink-yellow/40 px-2 py-0.5 text-[10px] uppercase hover:bg-ink-yellow hover:text-ink-black"
            >
              Dismiss
            </button>
          )}
        </div>
      )}
    </div>
  );
}
