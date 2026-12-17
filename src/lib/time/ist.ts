import type { WeekdayKey } from "@/types/database";

export const IST_TIMEZONE = "Asia/Kolkata";
const IST_OFFSET_MINUTES = 330; // +05:30
const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;

const WEEKDAY_KEYS: WeekdayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

/**
 * Parses YYYY-MM-DD and HH:mm in Asia/Kolkata (+05:30) and returns a UTC Date.
 */
export function istDateTimeToUtcDate(dateStr: string, timeStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) {
    throw new Error(`Invalid IST date/time: ${dateStr} ${timeStr}`);
  }
  const utcMs = Date.UTC(y, m - 1, d, hh, mm, 0, 0) - IST_OFFSET_MS;
  return new Date(utcMs);
}

export function istDateTimeToUtcIso(dateStr: string, timeStr: string): string {
  return istDateTimeToUtcDate(dateStr, timeStr).toISOString();
}

/**
 * Shifts a Date by +05:30 so UTC getters read IST wall-clock components safely.
 */
function toShiftedIstDate(input: Date | string): Date {
  const d = typeof input === "string" ? new Date(input) : input;
  return new Date(d.getTime() + IST_OFFSET_MS);
}

export function getIstTodayString(now: Date = new Date()): string {
  return utcToIstDateString(now.toISOString());
}

export function utcToIstDateString(iso: string | Date): string {
  const shifted = toShiftedIstDate(iso);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function utcToIstTimeString(iso: string | Date): string {
  const shifted = toShiftedIstDate(iso);
  const hh = String(shifted.getUTCHours()).padStart(2, "0");
  const mm = String(shifted.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function getIstWeekdayNumber(dateStr: string): number {
  const d = istDateTimeToUtcDate(dateStr, "12:00");
  return toShiftedIstDate(d).getUTCDay();
}

export function getIstWeekdayKey(dateStr: string): WeekdayKey {
  return WEEKDAY_KEYS[getIstWeekdayNumber(dateStr)];
}

export function getIstDayBoundsUtc(dateStr: string): { startIso: string; endIso: string } {
  const start = istDateTimeToUtcDate(dateStr, "00:00");
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

export function addDaysToIstDate(dateStr: string, days: number): string {
  const base = istDateTimeToUtcDate(dateStr, "12:00");
  const next = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  return utcToIstDateString(next);
}

export function addMinutesToIso(iso: string, minutes: number): string {
  return new Date(new Date(iso).getTime() + minutes * 60 * 1000).toISOString();
}

export function formatIstDate(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatIstTime(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

export function formatIstDateTime(iso: string | Date): string {
  return `${formatIstDate(iso)} · ${formatIstTime(iso)} IST`;
}

export function hhmmToMinutes(hhmm: string): number {
  const [hh, mm] = hhmm.split(":").map(Number);
  return hh * 60 + mm;
}

export function minutesToHhmm(totalMinutes: number): string {
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}
