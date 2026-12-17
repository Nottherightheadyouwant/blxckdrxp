import { getSupabaseAdmin } from "@/lib/supabase/admin";

interface RateLimitBucket {
  windowStart: number;
  hits: number;
}

const memoryStore = new Map<string, RateLimitBucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

function consumeMemoryRateLimit(
  key: string,
  windowSeconds: number,
  maxHits: number
): RateLimitResult {
  const now = Date.now();
  const entry = memoryStore.get(key);
  if (!entry || now - entry.windowStart >= windowSeconds * 1000) {
    memoryStore.set(key, { windowStart: now, hits: 1 });
    return { allowed: true, remaining: Math.max(maxHits - 1, 0), retryAfterSeconds: 0 };
  }

  if (entry.hits >= maxHits) {
    const elapsedSeconds = Math.floor((now - entry.windowStart) / 1000);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(windowSeconds - elapsedSeconds, 1),
    };
  }

  entry.hits += 1;
  return {
    allowed: true,
    remaining: Math.max(maxHits - entry.hits, 0),
    retryAfterSeconds: 0,
  };
}

/**
 * Distributed rate limiter backed by Supabase private.rate_limits (with memory fallback).
 */
export async function consumeRateLimit(
  key: string,
  windowSeconds: number,
  maxHits: number
): Promise<RateLimitResult> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return consumeMemoryRateLimit(key, windowSeconds, maxHits);
  }

  try {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin.rpc("consume_rate_limit", {
      p_key: key,
      p_window_seconds: windowSeconds,
      p_max_hits: maxHits,
    });

    if (error || !Array.isArray(data) || data.length === 0) {
      return consumeMemoryRateLimit(key, windowSeconds, maxHits);
    }

    const row = data[0] as {
      allowed: boolean;
      remaining: number;
      retry_after_seconds: number;
    };
    return {
      allowed: row.allowed,
      remaining: row.remaining,
      retryAfterSeconds: row.retry_after_seconds,
    };
  } catch {
    return consumeMemoryRateLimit(key, windowSeconds, maxHits);
  }
}

export function getClientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return headers.get("x-nf-client-connection-ip") || headers.get("x-real-ip") || "unknown";
}
