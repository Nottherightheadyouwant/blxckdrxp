"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { UserRole } from "@/types/database";

interface UseCrmRealtimeOptions<TSnapshot> {
  role: UserRole;
  initialData: TSnapshot;
  tables: string[];
  pollIntervalMs?: number;
  getChangeSummary?: (prev: TSnapshot, next: TSnapshot) => string | null;
}

/**
 * Keeps CRM state synchronized in real time without heavy Next.js router.refresh() calls:
 * 1. Listens to Supabase Realtime (postgres_changes) over WebSockets.
 * 2. Re-syncs immediately when the browser tab gains focus / visibility.
 * 3. Runs a lightweight background snapshot check while visible so updates still arrive
 *    automatically even if Realtime publication is blocked or pending setup.
 */
export function useCrmRealtime<TSnapshot>({
  role,
  initialData,
  tables,
  pollIntervalMs = 4000,
  getChangeSummary,
}: UseCrmRealtimeOptions<TSnapshot>) {
  const [data, setData] = useState<TSnapshot>(initialData);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(() =>
    new Date().toISOString()
  );
  const [realtimeStatus, setRealtimeStatus] = useState<
    "connecting" | "live" | "polling"
  >("connecting");
  const [liveNotice, setLiveNotice] = useState<string | null>(null);

  const dataRef = useRef<TSnapshot>(initialData);
  const inFlightRef = useRef(false);
  const loggedOutRef = useRef(false);
  const serializedRef = useRef<string>("");
  const debounceTimerRef = useRef<number | null>(null);
  const getSummaryRef = useRef(getChangeSummary);
  getSummaryRef.current = getChangeSummary;

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  // Keep serialized baseline synced on initial mount
  useEffect(() => {
    try {
      serializedRef.current = JSON.stringify(initialData);
    } catch {
      serializedRef.current = "";
    }
  }, [initialData]);

  const syncNow = useCallback(
    async (options?: { silent?: boolean; notifyOnRemoteChange?: boolean }) => {
      if (inFlightRef.current || loggedOutRef.current) return;
      inFlightRef.current = true;
      if (!options?.silent) {
        setIsSyncing(true);
      }

      try {
        const res = await fetch("/api/crm/snapshot", {
          method: "GET",
          cache: "no-store",
        });
        if (!res.ok || loggedOutRef.current) return;

        const payload = (await res.json()) as {
          role?: UserRole;
          snapshot?: TSnapshot;
          syncedAt?: string;
        };

        if (!payload.snapshot || payload.role !== role) return;

        const nextSerialized = JSON.stringify(payload.snapshot);
        if (nextSerialized !== serializedRef.current) {
          if (options?.notifyOnRemoteChange && getSummaryRef.current) {
            const msg = getSummaryRef.current(dataRef.current, payload.snapshot);
            if (msg) setLiveNotice(msg);
          }
          serializedRef.current = nextSerialized;
          dataRef.current = payload.snapshot;
          setData(payload.snapshot);
        }

        setLastSyncedAt(payload.syncedAt || new Date().toISOString());
      } catch {
        // Ignore transient network hiccups during background sync
      } finally {
        inFlightRef.current = false;
        setIsSyncing(false);
      }
    },
    [role]
  );

  // Supabase Realtime Postgres Changes subscription
  useEffect(() => {
    let client: ReturnType<typeof createSupabaseBrowserClient> | null = null;
    try {
      client = createSupabaseBrowserClient();
    } catch {
      setRealtimeStatus("polling");
      return;
    }

    const scheduleSync = () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        void syncNow({ silent: true, notifyOnRemoteChange: true });
      }, 150);
    };

    const channel = client.channel(`crm-realtime-${role}-${Date.now()}`);
    for (const table of tables) {
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        scheduleSync
      );
    }

    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        setRealtimeStatus("live");
      } else if (
        status === "CHANNEL_ERROR" ||
        status === "TIMED_OUT" ||
        status === "CLOSED"
      ) {
        setRealtimeStatus("polling");
      }
    });

    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
      void client?.removeChannel(channel);
    };
  }, [role, tables, syncNow]);

  // Fast background sync + instant tab focus/visibility sync
  useEffect(() => {
    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible" && !loggedOutRef.current) {
        void syncNow({ silent: true, notifyOnRemoteChange: true });
      }
    };

    const onLogout = () => {
      loggedOutRef.current = true;
    };

    window.addEventListener("focus", onFocusOrVisible);
    window.addEventListener("bd-crm-logout", onLogout);
    document.addEventListener("visibilitychange", onFocusOrVisible);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible" && !loggedOutRef.current) {
        void syncNow({ silent: true, notifyOnRemoteChange: true });
      }
    }, pollIntervalMs);

    return () => {
      window.removeEventListener("focus", onFocusOrVisible);
      window.removeEventListener("bd-crm-logout", onLogout);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      window.clearInterval(intervalId);
    };
  }, [pollIntervalMs, syncNow]);

  return {
    data,
    setData,
    syncNow,
    isSyncing,
    lastSyncedAt,
    realtimeStatus,
    liveNotice,
    dismissNotice: () => setLiveNotice(null),
  };
}
