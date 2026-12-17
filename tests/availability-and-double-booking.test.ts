import { describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import {
  computeAvailableSlotsForDate,
  type ArtistAvailabilityInput,
} from "@/lib/booking/availability";
import {
  getIstDayBoundsUtc,
  getIstWeekdayKey,
  istDateTimeToUtcIso,
  utcToIstDateString,
  utcToIstTimeString,
} from "@/lib/time/ist";
import type { StudioHoursMap } from "@/types/database";

const STANDARD_HOURS: StudioHoursMap = {
  sun: { open: "11:00", close: "20:00", closed: true },
  mon: { open: "11:00", close: "20:00", closed: false },
  tue: { open: "11:00", close: "20:00", closed: false },
  wed: { open: "11:00", close: "20:00", closed: false },
  thu: { open: "11:00", close: "20:00", closed: false },
  fri: { open: "11:00", close: "20:00", closed: false },
  sat: { open: "11:00", close: "20:00", closed: false },
};

describe("Asia/Kolkata (IST) date & availability engine", () => {
  it("converts IST wall-clock date/time accurately across UTC midnight boundaries", () => {
    // 2026-12-21 01:30 IST = 2026-12-20 20:00 UTC
    const utcIso = istDateTimeToUtcIso("2026-12-21", "01:30");
    expect(utcIso).toBe("2026-12-20T20:00:00.000Z");
    expect(utcToIstDateString(utcIso)).toBe("2026-12-21");
    expect(utcToIstTimeString(utcIso)).toBe("01:30");
    expect(getIstWeekdayKey("2026-12-21")).toBe("mon");

    const bounds = getIstDayBoundsUtc("2026-12-21");
    expect(bounds.startIso).toBe("2026-12-20T18:30:00.000Z");
    expect(bounds.endIso).toBe("2026-12-21T18:30:00.000Z");
  });

  it("blocks pending, accepted, reschedule_proposed, and approved time_off slots while freeing cancelled/no_show", () => {
    const targetDate = "2026-12-22"; // Tuesday
    const now = new Date("2026-12-21T06:00:00.000Z");

    const artist: ArtistAvailabilityInput = {
      artistId: "artist-akash",
      displayName: "Akash Priydarshi",
      workingStart: "11:00",
      workingEnd: "17:00",
      isWorking: true,
      timeOffs: [
        {
          starts_at: istDateTimeToUtcIso(targetDate, "15:00"),
          ends_at: istDateTimeToUtcIso(targetDate, "17:00"),
          status: "approved",
        },
        {
          // Pending time off must NOT block slots until approved
          starts_at: istDateTimeToUtcIso(targetDate, "11:00"),
          ends_at: istDateTimeToUtcIso(targetDate, "12:00"),
          status: "pending",
        },
      ],
      appointments: [
        {
          // Pending holds slot 12:00 - 13:30
          starts_at: istDateTimeToUtcIso(targetDate, "12:00"),
          ends_at: istDateTimeToUtcIso(targetDate, "13:30"),
          status: "pending",
        },
        {
          // Cancelled releases 13:30 - 15:00
          starts_at: istDateTimeToUtcIso(targetDate, "13:30"),
          ends_at: istDateTimeToUtcIso(targetDate, "15:00"),
          status: "cancelled",
        },
      ],
    };

    const slots = computeAvailableSlotsForDate({
      date: targetDate,
      studioHours: STANDARD_HOURS,
      durationMinutes: 90,
      artists: [artist],
      slotStepMinutes: 30,
      now,
    });

    const times = slots.map((s) => s.time);
    // 11:00 (90m -> 12:30) overlaps pending 12:00-13:30 -> blocked
    expect(times).not.toContain("11:00");
    expect(times).not.toContain("12:00");
    // 13:30 - 15:00 is free because the 13:30 appt was cancelled and time_off starts at 15:00
    expect(times).toContain("13:30");
    // 14:00 (90m -> 15:30) overlaps approved time_off at 15:00 -> blocked
    expect(times).not.toContain("14:00");
  });

  it("supports no-preference multi-artist pooling and blocks when all artists are booked", () => {
    const targetDate = "2026-12-23"; // Wednesday
    const now = new Date("2026-12-21T06:00:00.000Z");

    const akash: ArtistAvailabilityInput = {
      artistId: "artist-akash",
      displayName: "Akash Priydarshi",
      workingStart: "11:00",
      workingEnd: "13:00",
      isWorking: true,
      timeOffs: [],
      appointments: [
        {
          starts_at: istDateTimeToUtcIso(targetDate, "11:00"),
          ends_at: istDateTimeToUtcIso(targetDate, "12:30"),
          status: "accepted",
        },
      ],
    };

    const mehul: ArtistAvailabilityInput = {
      artistId: "artist-mehul",
      displayName: "Mehul Chauhan",
      workingStart: "11:00",
      workingEnd: "13:00",
      isWorking: true,
      timeOffs: [],
      appointments: [],
    };

    const slots = computeAvailableSlotsForDate({
      date: targetDate,
      studioHours: STANDARD_HOURS,
      durationMinutes: 90,
      artists: [akash, mehul],
      now,
    });

    const slot1100 = slots.find((s) => s.time === "11:00");
    expect(slot1100).toBeDefined();
    expect(slot1100?.availableArtistIds).toEqual(["artist-mehul"]);
  });
});

// Live Supabase integration checks (double-booking exclusion constraint & RLS isolation)
const hasLiveSupabase = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

describe.skipIf(!hasLiveSupabase)(
  "Live Supabase DB double-booking & RLS permissions",
  () => {
    function getLiveClients() {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
      const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
      const admin = createClient(url, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      return { url, anonKey, admin };
    }

    it("rejects overlapping appointments for the same artist at DB level (23P01)", async () => {
      const { admin } = getLiveClients();
      const [{ data: artist }, { data: studio }, { data: service }, { data: cust }] =
        await Promise.all([
          admin.from("artists").select("id").limit(1).single(),
          admin.from("studios").select("id").limit(1).single(),
          admin.from("services").select("id").limit(1).single(),
          admin.from("customers").select("id").limit(1).single(),
        ]);

      const start = istDateTimeToUtcIso("2027-01-15", "14:00");
      const end = istDateTimeToUtcIso("2027-01-15", "15:30");

      const first = await admin
        .from("appointments")
        .insert({
          customer_id: cust!.id,
          artist_id: artist!.id,
          studio_id: studio!.id,
          service_id: service!.id,
          status: "pending",
          starts_at: start,
          ends_at: end,
          idea_description: "DB exclusion test 1",
          placement: "Forearm",
          approximate_size: "3 in",
        })
        .select("id")
        .single();

      expect(first.error).toBeNull();

      const overlap = await admin.from("appointments").insert({
        customer_id: cust!.id,
        artist_id: artist!.id,
        studio_id: studio!.id,
        service_id: service!.id,
        status: "pending",
        starts_at: istDateTimeToUtcIso("2027-01-15", "14:30"),
        ends_at: istDateTimeToUtcIso("2027-01-15", "16:00"),
        idea_description: "DB exclusion test overlap",
        placement: "Forearm",
        approximate_size: "3 in",
      });

      expect(overlap.error?.code).toBe("23P01");

      if (first.data?.id) {
        await admin.from("appointments").delete().eq("id", first.data.id);
      }
    });

    it("enforces RLS: customer cannot read other customers; artist cannot read other artists", async () => {
      const { url, anonKey } = getLiveClients();
      const demoPass = process.env.DEMO_SEED_PASSWORD || "DemoInk#2026";
      const custClient = createClient(url, anonKey);
      const { error: custLoginErr } = await custClient.auth.signInWithPassword({
        email: "customer1.demo@example.com",
        password: demoPass,
      });
      expect(custLoginErr).toBeNull();

      const { data: visibleCustomers } = await custClient
        .from("customers")
        .select("id, customer_code");
      expect(visibleCustomers?.length).toBe(1);

      const artistClient = createClient(url, anonKey);
      const { error: artLoginErr } = await artistClient.auth.signInWithPassword({
        email: "akash.demo@blackdroptattooart.com",
        password: demoPass,
      });
      expect(artLoginErr).toBeNull();

      const { data: meArtist } = await artistClient
        .from("artists")
        .select("id")
        .eq("slug", "akash-priydarshi")
        .single();

      const { data: visibleAppts } = await artistClient
        .from("appointments")
        .select("id, artist_id");

      expect(
        (visibleAppts ?? []).every((a) => a.artist_id === meArtist?.id)
      ).toBe(true);
    });
  }
);
