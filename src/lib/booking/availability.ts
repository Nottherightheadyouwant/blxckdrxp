import {
  getIstWeekdayKey,
  hhmmToMinutes,
  istDateTimeToUtcDate,
  minutesToHhmm,
} from "@/lib/time/ist";
import type { AppointmentStatus, StudioHoursMap } from "@/types/database";

export const BLOCKING_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  "pending",
  "accepted",
  "reschedule_proposed",
];

export interface ArtistAvailabilityInput {
  artistId: string;
  displayName: string;
  workingStart: string | null; // HH:mm or HH:mm:ss
  workingEnd: string | null;
  isWorking: boolean;
  timeOffs: Array<{ starts_at: string; ends_at: string; status: string }>;
  appointments: Array<{
    starts_at: string;
    ends_at: string;
    status: AppointmentStatus;
  }>;
}

export interface AvailableSlot {
  time: string; // HH:mm in Asia/Kolkata
  startsAtIso: string;
  endsAtIso: string;
  availableArtistIds: string[];
}

export function intervalsOverlap(
  aStartMs: number,
  aEndMs: number,
  bStartMs: number,
  bEndMs: number
): boolean {
  return aStartMs < bEndMs && aEndMs > bStartMs;
}

export function computeAvailableSlotsForDate(params: {
  date: string; // YYYY-MM-DD in Asia/Kolkata
  studioHours: StudioHoursMap;
  durationMinutes: number;
  artists: ArtistAvailabilityInput[];
  slotStepMinutes?: number;
  now?: Date;
}): AvailableSlot[] {
  const {
    date,
    studioHours,
    durationMinutes,
    artists,
    slotStepMinutes = 30,
    now = new Date(),
  } = params;

  const weekdayKey = getIstWeekdayKey(date);
  const dayHours = studioHours[weekdayKey];
  if (!dayHours || dayHours.closed) {
    return [];
  }

  const studioOpenMin = hhmmToMinutes(dayHours.open);
  const studioCloseMin = hhmmToMinutes(dayHours.close);
  if (studioCloseMin <= studioOpenMin) {
    return [];
  }

  const nowMs = now.getTime();
  const slotMap = new Map<string, AvailableSlot>();

  for (const artist of artists) {
    if (!artist.isWorking || !artist.workingStart || !artist.workingEnd) {
      continue;
    }

    const artistStartMin = hhmmToMinutes(artist.workingStart.slice(0, 5));
    const artistEndMin = hhmmToMinutes(artist.workingEnd.slice(0, 5));

    const windowStart = Math.max(studioOpenMin, artistStartMin);
    const windowEnd = Math.min(studioCloseMin, artistEndMin);

    if (windowEnd - windowStart < durationMinutes) {
      continue;
    }

    const approvedTimeOffs = artist.timeOffs
      .filter((t) => t.status === "approved")
      .map((t) => ({
        startMs: new Date(t.starts_at).getTime(),
        endMs: new Date(t.ends_at).getTime(),
      }));

    const blockingAppts = artist.appointments
      .filter((a) => BLOCKING_APPOINTMENT_STATUSES.includes(a.status))
      .map((a) => ({
        startMs: new Date(a.starts_at).getTime(),
        endMs: new Date(a.ends_at).getTime(),
      }));

    for (
      let startMin = windowStart;
      startMin + durationMinutes <= windowEnd;
      startMin += slotStepMinutes
    ) {
      const timeStr = minutesToHhmm(startMin);
      const startDate = istDateTimeToUtcDate(date, timeStr);
      const startMs = startDate.getTime();
      const endMs = startMs + durationMinutes * 60 * 1000;

      if (startMs <= nowMs) {
        continue;
      }

      const hasTimeOffConflict = approvedTimeOffs.some((t) =>
        intervalsOverlap(startMs, endMs, t.startMs, t.endMs)
      );
      if (hasTimeOffConflict) {
        continue;
      }

      const hasApptConflict = blockingAppts.some((a) =>
        intervalsOverlap(startMs, endMs, a.startMs, a.endMs)
      );
      if (hasApptConflict) {
        continue;
      }

      const existing = slotMap.get(timeStr);
      if (existing) {
        existing.availableArtistIds.push(artist.artistId);
      } else {
        slotMap.set(timeStr, {
          time: timeStr,
          startsAtIso: startDate.toISOString(),
          endsAtIso: new Date(endMs).toISOString(),
          availableArtistIds: [artist.artistId],
        });
      }
    }
  }

  return Array.from(slotMap.values()).sort((a, b) =>
    a.time.localeCompare(b.time)
  );
}
