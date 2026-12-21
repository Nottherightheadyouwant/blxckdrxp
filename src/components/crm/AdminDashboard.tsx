"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Check,
  Clock,
  Copy,
  FileCheck2,
  FileText,
  ImagePlus,
  MessageCircle,
  Search,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  addDaysToIstDate,
  formatIstDate,
  formatIstDateTime,
  getIstTodayString,
  utcToIstDateString,
  utcToIstTimeString,
} from "@/lib/time/ist";
import { buildWhatsAppDeepLink } from "@/lib/notifications/whatsapp";
import { useCrmRealtime } from "@/hooks/useCrmRealtime";
import type {
  AdminAppointment,
  AdminSnapshot,
} from "@/lib/data/crm-snapshots";
import { PrivateMediaButton } from "./PrivateMediaButton";
import { FeedbackBanner, type FeedbackState } from "./FeedbackBanner";
import { LiveSyncBar } from "./LiveSyncBar";
import { AdminConsentModal } from "./AdminConsentModal";
import type {
  StudioHoursMap,
  ServiceRow,
  StudioRow,
  WeekdayKey,
} from "@/types/database";

type AdminTab =
  | "today"
  | "calendar"
  | "customers"
  | "artists"
  | "studio_gallery"
  | "reports_audit";

const ADMIN_REALTIME_TABLES = [
  "appointments",
  "customers",
  "artists",
  "studios",
  "services",
  "working_hours",
  "time_off",
  "work_records",
  "media",
  "audit_log",
];

type AdminDashboardProps = AdminSnapshot;

const WEEKDAYS: { num: number; key: WeekdayKey; label: string }[] = [
  { num: 0, key: "sun", label: "Sun" },
  { num: 1, key: "mon", label: "Mon" },
  { num: 2, key: "tue", label: "Tue" },
  { num: 3, key: "wed", label: "Wed" },
  { num: 4, key: "thu", label: "Thu" },
  { num: 5, key: "fri", label: "Fri" },
  { num: 6, key: "sat", label: "Sat" },
];

export function AdminDashboard({
  appointments: initialAppointments,
  customers: initialCustomers,
  artists: initialArtists,
  studios: initialStudios,
  services: initialServices,
  workingHours: initialWorkingHours,
  timeOffs: initialTimeOffs,
  workRecords: initialWorkRecords,
  mediaRows: initialMediaRows,
  auditLogs: initialAuditLogs,
}: AdminDashboardProps) {
  const initialSnapshot = useMemo<AdminSnapshot>(
    () => ({
      appointments: initialAppointments,
      customers: initialCustomers,
      artists: initialArtists,
      studios: initialStudios,
      services: initialServices,
      workingHours: initialWorkingHours,
      timeOffs: initialTimeOffs,
      workRecords: initialWorkRecords,
      mediaRows: initialMediaRows,
      auditLogs: initialAuditLogs,
    }),
    [
      initialAppointments,
      initialCustomers,
      initialArtists,
      initialStudios,
      initialServices,
      initialWorkingHours,
      initialTimeOffs,
      initialWorkRecords,
      initialMediaRows,
      initialAuditLogs,
    ]
  );

  const {
    data: snapshot,
    syncNow,
    isSyncing,
    lastSyncedAt,
    realtimeStatus,
    liveNotice,
    dismissNotice,
  } = useCrmRealtime<AdminSnapshot>({
    role: "admin",
    initialData: initialSnapshot,
    tables: ADMIN_REALTIME_TABLES,
    pollIntervalMs: 4000,
    getChangeSummary: (prev, next) => {
      if (next.appointments.length > prev.appointments.length) {
        const diff = next.appointments.length - prev.appointments.length;
        return `${diff} new booking ${diff === 1 ? "entry" : "entries"} received live.`;
      }
      const prevConsents = prev.appointments.filter((a) => a.consent_signed_at).length;
      const nextConsents = next.appointments.filter((a) => a.consent_signed_at).length;
      if (nextConsents > prevConsents) {
        return "A customer just signed their pre-visit consent form.";
      }
      if (next.timeOffs.length > prev.timeOffs.length) {
        return "New artist time-off request received.";
      }
      return "Live CRM data updated.";
    },
  });

  const {
    appointments,
    customers,
    artists,
    studios,
    services,
    workingHours,
    timeOffs,
    workRecords,
    mediaRows,
    auditLogs,
  } = snapshot;

  const [tab, setTab] = useState<AdminTab>("today");
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [tempSecretNotice, setTempSecretNotice] = useState<string | null>(null);
  const [consentModalApptId, setConsentModalApptId] = useState<string | null>(null);

  // Appointment editor state
  const [editingApptId, setEditingApptId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editTime, setEditTime] = useState("");
  const [editDuration, setEditDuration] = useState(90);
  const [editArtistId, setEditArtistId] = useState("");
  const [editStudioId, setEditStudioId] = useState("");
  const [editReason, setEditReason] = useState("");
  const [cancelReasonMap, setCancelReasonMap] = useState<Record<string, string>>({});

  // Calendar state
  const [calView, setCalView] = useState<"day" | "week" | "month">("week");
  const [calDate, setCalDate] = useState(getIstTodayString());
  const [calStudioFilter, setCalStudioFilter] = useState("all");
  const [calArtistFilter, setCalArtistFilter] = useState("all");

  // Customer search & walk-in state
  const [custQuery, setCustQuery] = useState("");
  const [notesByCustomerId, setNotesByCustomerId] = useState<Record<string, string>>({});
  const [walkInName, setWalkInName] = useState("");
  const [walkInEmail, setWalkInEmail] = useState("");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [walkInNotes, setWalkInNotes] = useState("");

  // Add artist state
  const [newArtistName, setNewArtistName] = useState("");
  const [newArtistEmail, setNewArtistEmail] = useState("");
  const [newArtistPhone, setNewArtistPhone] = useState("");
  const [newArtistTitle, setNewArtistTitle] = useState("Tattoo Artist");
  const [newArtistSpecs, setNewArtistSpecs] = useState("Line art, Portrait");
  const [newArtistStudioIds, setNewArtistStudioIds] = useState<string[]>(
    studios[0] ? [studios[0].id] : []
  );

  // Working hours edit state
  const [whArtistId, setWhArtistId] = useState(artists[0]?.id || "");
  const [whStudioId, setWhStudioId] = useState(studios[0]?.id || "");

  // Gallery upload state
  const [galArtistId, setGalArtistId] = useState(artists[0]?.id || "");
  const [galServiceId, setGalServiceId] = useState(services[0]?.id || "");
  const [galCaption, setGalCaption] = useState("");
  const [galPhoto, setGalPhoto] = useState<File | null>(null);
  const [galStencil, setGalStencil] = useState<File | null>(null);

  const todayIst = getIstTodayString();

  const pendingAppointments = useMemo(
    () => appointments.filter((a) => a.status === "pending"),
    [appointments]
  );

  const todayAppointments = useMemo(
    () =>
      appointments.filter(
        (a) =>
          utcToIstDateString(a.starts_at) === todayIst &&
          !["cancelled", "no_show"].includes(a.status)
      ),
    [appointments, todayIst]
  );

  const filteredCalendarAppointments = useMemo(() => {
    const startBound =
      calView === "day"
        ? calDate
        : calView === "week"
          ? calDate
          : `${calDate.slice(0, 7)}-01`;
    const endBound =
      calView === "day"
        ? calDate
        : calView === "week"
          ? addDaysToIstDate(calDate, 6)
          : `${calDate.slice(0, 7)}-31`;

    return appointments.filter((a) => {
      if (calStudioFilter !== "all" && a.studio_id !== calStudioFilter) return false;
      if (calArtistFilter !== "all" && a.artist_id !== calArtistFilter) return false;
      const d = utcToIstDateString(a.starts_at);
      return d >= startBound && d <= endBound;
    });
  }, [appointments, calView, calDate, calStudioFilter, calArtistFilter]);

  const filteredCustomers = useMemo(() => {
    const q = custQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.customer_code.toLowerCase().includes(q) ||
        c.profiles.full_name.toLowerCase().includes(q) ||
        (c.profiles.phone ?? "").toLowerCase().includes(q) ||
        c.profiles.email.toLowerCase().includes(q)
    );
  }, [customers, custQuery]);

  // Reports calculations
  const reports = useMemo(() => {
    const totalRevenue = workRecords.reduce(
      (sum, w) => sum + Number(w.amount_inr || 0),
      0
    );
    const byArtist = artists.map((ar) => {
      const arAppts = appointments.filter((a) => a.artist_id === ar.id);
      const arWork = workRecords.filter((w) => w.artist_id === ar.id);
      return {
        artistCode: ar.artist_code,
        displayName: ar.display_name,
        bookings: arAppts.length,
        completed: arWork.length,
        revenue: arWork.reduce((s, w) => s + Number(w.amount_inr || 0), 0),
      };
    });
    return {
      totalBookings: appointments.length,
      completedCount: workRecords.length,
      totalRevenue,
      byArtist,
    };
  }, [appointments, workRecords, artists]);

  async function handleApptAction(payload: Record<string, unknown>) {
    setFeedback(null);
    const res = await fetch("/api/admin/appointments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setFeedback({
        type: "error",
        text: data.error || "Appointment action failed.",
      });
      return;
    }
    setFeedback({
      type: "success",
      text: "Appointment updated and notification queued.",
    });
    setEditingApptId(null);
    await syncNow();
  }

  async function handleCreateWalkIn(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setTempSecretNotice(null);
    const res = await fetch("/api/admin/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: walkInName,
        email: walkInEmail,
        phone: walkInPhone,
        is18PlusConfirmed: true,
        adminNotes: walkInNotes,
      }),
    });
    const data = (await res.json()) as {
      error?: string;
      customerCode?: string;
      temporaryPassword?: string;
    };
    if (!res.ok) {
      setFeedback({
        type: "error",
        text: data.error || "Failed to create walk-in customer.",
      });
      return;
    }
    setTempSecretNotice(
      `Walk-in account ${data.customerCode} created. One-time temporary password (copy now, shown once): ${data.temporaryPassword}`
    );
    setWalkInName("");
    setWalkInEmail("");
    setWalkInPhone("");
    setWalkInNotes("");
    await syncNow();
  }

  async function handleCustomerPatch(
    payload:
      | { action: "update_notes"; customerId: string; adminNotes: string }
      | { action: "reset_password"; customerId: string }
  ) {
    setFeedback(null);
    setTempSecretNotice(null);
    const res = await fetch("/api/admin/customers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      error?: string;
      temporaryPassword?: string;
    };
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Customer update failed." });
      return;
    }
    if (data.temporaryPassword) {
      setTempSecretNotice(
        `One-time reset password (customer must change at next login): ${data.temporaryPassword}`
      );
    } else {
      setFeedback({ type: "success", text: "Customer notes updated." });
    }
    await syncNow();
  }

  async function handleAddArtist(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setTempSecretNotice(null);
    const res = await fetch("/api/admin/artists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: newArtistName,
        email: newArtistEmail,
        phone: newArtistPhone || undefined,
        roleTitle: newArtistTitle,
        specialties: newArtistSpecs
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        studioIds: newArtistStudioIds,
        isPublic: true,
      }),
    });
    const data = (await res.json()) as {
      error?: string;
      artistCode?: string;
      temporaryPassword?: string;
    };
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Failed to create artist." });
      return;
    }
    setTempSecretNotice(
      `Artist ${data.artistCode} created. One-time temporary password: ${data.temporaryPassword}`
    );
    setNewArtistName("");
    setNewArtistEmail("");
    setNewArtistPhone("");
    await syncNow();
  }

  async function handleArtistPatch(payload: Record<string, unknown>) {
    setFeedback(null);
    setTempSecretNotice(null);
    const res = await fetch("/api/admin/artists", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      error?: string;
      temporaryPassword?: string;
    };
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Artist update failed." });
      return;
    }
    if (data.temporaryPassword) {
      setTempSecretNotice(
        `Artist one-time temporary password: ${data.temporaryPassword}`
      );
    } else {
      setFeedback({ type: "success", text: "Artist settings updated." });
    }
    await syncNow();
  }

  async function handleTimeOffReview(
    timeOffId: string,
    status: "approved" | "rejected"
  ) {
    const res = await fetch("/api/admin/time-off", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timeOffId, status }),
    });
    if (res.ok) {
      setFeedback({ type: "success", text: `Time-off request ${status}.` });
      await syncNow();
    } else {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setFeedback({ type: "error", text: data.error || "Could not review time-off request." });
    }
  }

  async function handleStudioUpdate(studio: StudioRow, nextHours: StudioHoursMap, nextPhone: string) {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "studio",
        studioId: studio.id,
        phone: nextPhone || null,
        hours: nextHours,
      }),
    });
    if (res.ok) {
      setFeedback({ type: "success", text: `Updated ${studio.name} hours & contact.` });
      await syncNow();
    } else {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setFeedback({ type: "error", text: data.error || "Could not update studio settings." });
    }
  }

  async function handleServiceUpdate(
    service: ServiceRow,
    duration: number,
    isActive: boolean
  ) {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "service",
        serviceId: service.id,
        defaultDurationMinutes: duration,
        description: service.description,
        isActive,
      }),
    });
    if (res.ok) {
      setFeedback({ type: "success", text: `Updated ${service.name}.` });
      await syncNow();
    } else {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setFeedback({ type: "error", text: data.error || "Could not update service." });
    }
  }

  async function handleGalleryUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!galPhoto) return;
    setFeedback(null);
    const fd = new FormData();
    fd.append("photo", galPhoto);
    if (galStencil) fd.append("stencil", galStencil);
    fd.append("artistId", galArtistId);
    fd.append("serviceId", galServiceId);
    fd.append("caption", galCaption);

    const res = await fetch("/api/admin/settings", {
      method: "POST",
      body: fd,
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Gallery upload failed." });
      return;
    }
    setFeedback({ type: "success", text: "Published piece added to public gallery." });
    setGalCaption("");
    setGalPhoto(null);
    setGalStencil(null);
    await syncNow();
  }

  async function toggleMediaPublic(mediaId: string, isPublic: boolean) {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "media_toggle", mediaId, isPublic }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Could not toggle visibility." });
      return;
    }
    setFeedback({
      type: "success",
      text: isPublic ? "Photo published to gallery." : "Photo set to private.",
    });
    await syncNow();
  }

  async function copyConsentLink(appointmentId: string) {
    const link = `${window.location.origin}/customer/consent/${appointmentId}`;
    try {
      await navigator.clipboard.writeText(link);
      setFeedback({
        type: "success",
        text: "Customer consent link copied to clipboard.",
      });
    } catch {
      setFeedback({
        type: "error",
        text: `Copy link manually: ${link}`,
      });
    }
  }

  function renderAppointmentCard(appt: AdminAppointment) {
    const refs = mediaRows.filter(
      (m) => m.appointment_id === appt.id && m.kind === "reference"
    );
    const hasStarted =
      new Date(appt.starts_at).getTime() <= new Date(lastSyncedAt).getTime();
    const canAdminCancel =
      !["completed", "cancelled", "no_show"].includes(appt.status) &&
      !(appt.status === "accepted" && hasStarted);
    const canMarkNoShow =
      appt.status === "completed" ||
      (["accepted", "pending", "reschedule_proposed"].includes(appt.status) &&
        hasStarted);
    const waText = `Hi ${appt.customers.profiles.full_name} (${appt.customers.customer_code}), regarding your ${appt.services.name} appointment at ${appt.studios.name} on ${formatIstDateTime(appt.starts_at)} with ${appt.artists.display_name} — Black Drop Tattoo Art.`;
    const waConsentText =
      typeof window !== "undefined"
        ? `Hi ${appt.customers.profiles.full_name} (${appt.customers.customer_code}), please sign your Black Drop Tattoo Art pre-visit risk & consent form before visiting: ${window.location.origin}/customer/consent/${appt.id}`
        : "";
    const waLink = buildWhatsAppDeepLink(appt.customers.profiles.phone, waText);
    const waConsentLink = waConsentText
      ? buildWhatsAppDeepLink(appt.customers.profiles.phone, waConsentText)
      : null;

    return (
      <article
        key={appt.id}
        className="min-w-0 border border-ink-bone/15 bg-ink-surface p-4 sm:p-5 space-y-3 break-words"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="border border-ink-yellow/50 bg-ink-black px-2 py-0.5 font-mono text-[11px] uppercase text-ink-yellow">
                {appt.status.replace("_", " ")}
              </span>
              <span className="font-mono text-xs text-ink-muted">
                {appt.customers.customer_code}
              </span>
              <span
                className={`border px-2 py-0.5 font-mono text-[10px] uppercase ${appt.consent_signed_at
                    ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-300"
                    : "border-amber-400/40 bg-amber-950/40 text-amber-200"
                  }`}
              >
                {appt.consent_signed_at ? "Consent Signed" : "Consent Pending"}
              </span>
              {!appt.has_artist_preference && (
                <span className="border border-ink-bone/20 px-2 py-0.5 font-mono text-[10px] uppercase text-ink-muted">
                  Auto-assigned (No preference)
                </span>
              )}
            </div>
            <h3 className="mt-1.5 font-display text-2xl font-bold uppercase">
              {appt.customers.profiles.full_name} · {appt.services.name}
            </h3>
            <p className="font-mono text-xs text-ink-muted">
              {formatIstDateTime(appt.starts_at)} ({appt.duration_minutes} min) ·{" "}
              {appt.artists.display_name} · {appt.studios.city}
            </p>
            <p className="font-mono text-xs text-ink-muted">
              Phone: {appt.customers.profiles.phone ?? "—"} · Email:{" "}
              {appt.customers.profiles.email}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {appt.consent_signed_at ? (
              <button
                type="button"
                onClick={() => setConsentModalApptId(appt.id)}
                className="inline-flex items-center gap-1.5 border border-emerald-500/50 bg-emerald-950/35 px-3 py-1.5 font-mono text-xs uppercase text-emerald-200 hover:bg-emerald-900/40"
              >
                <FileCheck2 className="h-3.5 w-3.5" />
                View Consent
              </button>
            ) : (
              !["cancelled", "no_show", "completed"].includes(appt.status) && (
                <>
                  <Link
                    href={`/admin/consent/${appt.id}`}
                    className="inline-flex items-center gap-1.5 border border-amber-400/50 bg-amber-950/30 px-3 py-1.5 font-mono text-xs uppercase text-amber-200 hover:border-ink-yellow"
                  >
                    <FileCheck2 className="h-3.5 w-3.5" />
                    Collect Consent
                  </Link>
                  <button
                    type="button"
                    onClick={() => copyConsentLink(appt.id)}
                    className="inline-flex items-center gap-1 border border-ink-bone/25 px-2.5 py-1.5 font-mono text-xs uppercase text-ink-bone hover:border-ink-yellow"
                    title="Copy customer consent link"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Link
                  </button>
                  {waConsentLink && (
                    <a
                      href={waConsentLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 border border-amber-400/40 px-2.5 py-1.5 font-mono text-xs uppercase text-amber-200 hover:border-ink-yellow"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Send Consent WA
                    </a>
                  )}
                </>
              )
            )}
            {waLink && (
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 border border-emerald-500/40 bg-emerald-950/30 px-3 py-1.5 font-mono text-xs uppercase text-emerald-200 hover:bg-emerald-900/40"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp
              </a>
            )}
            {appt.status === "pending" && (
              <button
                type="button"
                onClick={() =>
                  handleApptAction({ action: "accept", appointmentId: appt.id })
                }
                className="inline-flex items-center gap-1 bg-ink-yellow px-3 py-1.5 font-mono text-xs font-bold uppercase text-ink-black hover:bg-ink-yellow-deep"
              >
                <Check className="h-3.5 w-3.5" />
                Accept
              </button>
            )}
            {canMarkNoShow && (
              <button
                type="button"
                onClick={() =>
                  handleApptAction({ action: "no_show", appointmentId: appt.id })
                }
                className="border border-red-400/40 bg-red-950/30 px-3 py-1.5 font-mono text-xs uppercase text-red-200 hover:bg-red-900/40"
              >
                Mark No-Show
              </button>
            )}
            {!["cancelled", "no_show"].includes(appt.status) && (
              <button
                type="button"
                onClick={() => {
                  setEditingApptId(editingApptId === appt.id ? null : appt.id);
                  setEditDate(utcToIstDateString(appt.starts_at));
                  setEditTime(utcToIstTimeString(appt.starts_at));
                  setEditDuration(appt.duration_minutes);
                  setEditArtistId(appt.artist_id);
                  setEditStudioId(appt.studio_id);
                  setEditReason("");
                }}
                className="border border-ink-bone/25 px-3 py-1.5 font-mono text-xs uppercase text-ink-bone hover:border-ink-yellow"
              >
                Modify / Propose
              </button>
            )}
          </div>
        </div>

        <p className="text-sm text-ink-bone/85">
          <strong className="text-ink-muted">Idea:</strong> {appt.idea_description} ·{" "}
          <strong className="text-ink-muted">Placement:</strong> {appt.placement} ·{" "}
          <strong className="text-ink-muted">Size:</strong> {appt.approximate_size}
        </p>

        {refs.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {refs.map((r, i) => (
              <PrivateMediaButton
                key={r.id}
                mediaId={r.id}
                label={`Reference #${i + 1}`}
              />
            ))}
          </div>
        )}

        {editingApptId === appt.id && (
          <div className="border border-ink-yellow/50 bg-ink-black p-4 space-y-3">
            <p className="font-mono text-xs uppercase tracking-wider text-ink-yellow">
              Modify Slot, Artist, Studio, or Duration (IST)
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="border border-ink-bone/20 bg-ink-surface px-2.5 py-2 font-mono text-xs text-ink-bone"
              />
              <input
                type="time"
                value={editTime}
                onChange={(e) => setEditTime(e.target.value)}
                className="border border-ink-bone/20 bg-ink-surface px-2.5 py-2 font-mono text-xs text-ink-bone"
              />
              <input
                type="number"
                min={15}
                max={480}
                step={15}
                value={editDuration}
                onChange={(e) => setEditDuration(Number(e.target.value))}
                className="border border-ink-bone/20 bg-ink-surface px-2.5 py-2 font-mono text-xs text-ink-bone"
              />
              <select
                value={editArtistId}
                onChange={(e) => setEditArtistId(e.target.value)}
                className="border border-ink-bone/20 bg-ink-surface px-2.5 py-2 text-xs text-ink-bone"
              >
                {artists.map((ar) => (
                  <option key={ar.id} value={ar.id}>
                    {ar.display_name} ({ar.artist_code})
                  </option>
                ))}
              </select>
              <select
                value={editStudioId}
                onChange={(e) => setEditStudioId(e.target.value)}
                className="border border-ink-bone/20 bg-ink-surface px-2.5 py-2 text-xs text-ink-bone"
              >
                {studios.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Reason / note for audit & email"
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                className="border border-ink-bone/20 bg-ink-surface px-2.5 py-2 text-xs text-ink-bone"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  handleApptAction({
                    action: "propose_reschedule",
                    appointmentId: appt.id,
                    date: editDate,
                    slotTime: editTime,
                    durationMinutes: editDuration,
                    artistId: editArtistId,
                    studioId: editStudioId,
                    reason: editReason || undefined,
                  })
                }
                className="bg-ink-yellow px-3 py-1.5 font-mono text-xs font-bold uppercase text-ink-black"
              >
                Propose Time to Customer
              </button>
              <button
                type="button"
                onClick={() =>
                  handleApptAction({
                    action: "modify_direct",
                    appointmentId: appt.id,
                    date: editDate,
                    slotTime: editTime,
                    durationMinutes: editDuration,
                    artistId: editArtistId,
                    studioId: editStudioId,
                    reason: editReason || undefined,
                  })
                }
                className="border border-ink-yellow px-3 py-1.5 font-mono text-xs uppercase text-ink-yellow"
              >
                Apply Directly
              </button>
              <button
                type="button"
                onClick={() =>
                  handleApptAction({
                    action: "no_show",
                    appointmentId: appt.id,
                  })
                }
                className="border border-ink-bone/30 px-3 py-1.5 font-mono text-xs uppercase text-ink-muted"
              >
                Mark No-Show
              </button>
            </div>

            {canAdminCancel && (
              <div className="flex flex-wrap gap-2 border-t border-ink-bone/10 pt-3">
                <input
                  type="text"
                  placeholder="Mandatory cancellation reason..."
                  value={cancelReasonMap[appt.id] || ""}
                  onChange={(e) =>
                    setCancelReasonMap((p) => ({ ...p, [appt.id]: e.target.value }))
                  }
                  className="min-w-0 flex-1 border border-ink-bone/20 bg-ink-surface px-2.5 py-2 text-base text-ink-bone sm:py-1.5 sm:text-xs"
                />
                <button
                  type="button"
                  disabled={(cancelReasonMap[appt.id] || "").trim().length < 3}
                  onClick={() =>
                    handleApptAction({
                      action: "cancel",
                      appointmentId: appt.id,
                      reason: cancelReasonMap[appt.id],
                    })
                  }
                  className="inline-flex items-center gap-1 border border-red-500/40 bg-red-950/40 px-3 py-1.5 font-mono text-xs uppercase text-red-200 disabled:opacity-40"
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel with Reason
                </button>
              </div>
            )}
          </div>
        )}
      </article>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      <LiveSyncBar
        realtimeStatus={realtimeStatus}
        lastSyncedAt={lastSyncedAt}
        isSyncing={isSyncing}
        onSyncNow={() => syncNow()}
        liveNotice={liveNotice}
        onDismissNotice={dismissNotice}
      />

      {/* Admin Navigation Tabs (horizontally scrollable on 390px mobile) */}
      <nav
        aria-label="Admin sections"
        className="flex w-full max-w-full gap-2 overflow-x-auto border-b border-ink-bone/15 pb-4"
      >
        {(
          [
            ["today", "Today & Pending", Clock],
            ["calendar", "Calendar", Calendar],
            ["customers", "Customers", Users],
            ["artists", "Artists & Hours", UserPlus],
            ["studio_gallery", "Studios & Gallery", Settings],
            ["reports_audit", "Reports & Audit", FileText],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex shrink-0 items-center gap-1.5 px-3.5 py-2.5 font-mono text-xs uppercase tracking-wider transition ${tab === key
                ? "bg-ink-yellow font-bold text-ink-black"
                : "border border-ink-bone/15 bg-ink-surface text-ink-bone hover:border-ink-yellow"
              }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </nav>

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {tempSecretNotice && (
        <div className="border border-emerald-500/60 bg-emerald-950/30 px-4 py-3 font-mono text-xs text-emerald-200">
          {tempSecretNotice}
        </div>
      )}

      {/* TAB 1: TODAY & PENDING */}
      {tab === "today" && (
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="font-display text-2xl font-bold uppercase text-ink-yellow">
              Pending Requests ({pendingAppointments.length})
            </h2>
            {pendingAppointments.length === 0 ? (
              <p className="border border-ink-bone/15 bg-ink-surface p-4 text-sm text-ink-muted">
                All booking requests have been reviewed.
              </p>
            ) : (
              <div className="grid gap-4">
                {pendingAppointments.map(renderAppointmentCard)}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-bold uppercase">
              Today&apos;s Schedule · {formatIstDate(new Date())} ({todayAppointments.length})
            </h2>
            {todayAppointments.length === 0 ? (
              <p className="border border-ink-bone/15 bg-ink-surface p-4 text-sm text-ink-muted">
                No appointments scheduled for today (IST).
              </p>
            ) : (
              <div className="grid gap-4">
                {todayAppointments.map(renderAppointmentCard)}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: CALENDAR */}
      {tab === "calendar" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border border-ink-bone/15 bg-ink-surface p-4">
            <div className="flex flex-wrap gap-2">
              {(["day", "week", "month"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setCalView(mode)}
                  className={`px-3 py-1.5 font-mono text-xs uppercase ${calView === mode
                      ? "bg-ink-yellow font-bold text-ink-black"
                      : "border border-ink-bone/20 text-ink-bone"
                    }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="date"
                value={calDate}
                onChange={(e) => setCalDate(e.target.value)}
                className="border border-ink-bone/20 bg-ink-black px-2.5 py-1.5 font-mono text-xs text-ink-bone"
              />
              <select
                value={calStudioFilter}
                onChange={(e) => setCalStudioFilter(e.target.value)}
                className="border border-ink-bone/20 bg-ink-black px-2.5 py-1.5 text-xs text-ink-bone"
              >
                <option value="all">All Studios</option>
                {studios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.city}
                  </option>
                ))}
              </select>
              <select
                value={calArtistFilter}
                onChange={(e) => setCalArtistFilter(e.target.value)}
                className="border border-ink-bone/20 bg-ink-black px-2.5 py-1.5 text-xs text-ink-bone"
              >
                <option value="all">All Artists</option>
                {artists.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.display_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4">
            {filteredCalendarAppointments.length === 0 ? (
              <p className="border border-ink-bone/15 bg-ink-surface p-5 text-sm text-ink-muted">
                No appointments match this {calView} range and filter.
              </p>
            ) : (
              filteredCalendarAppointments.map(renderAppointmentCard)
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CUSTOMERS */}
      {tab === "customers" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-ink-muted" />
              <input
                id="customer-search-query"
                name="customerSearch"
                type="search"
                aria-label="Search customers by ID, name, phone, or email"
                value={custQuery}
                onChange={(e) => setCustQuery(e.target.value)}
                placeholder="Search by Customer ID (BD-C-00001), name, phone, or email..."
                className="w-full border border-ink-bone/20 bg-ink-surface py-2.5 pl-10 pr-4 text-base text-ink-bone focus:border-ink-yellow focus:outline-none sm:text-sm"
              />
            </div>

            <div className="space-y-3">
              {filteredCustomers.map((c) => {
                const custAppts = appointments
                  .filter((a) => a.customer_id === c.id)
                  .sort((a, b) => b.starts_at.localeCompare(a.starts_at));
                return (
                  <div
                    key={c.id}
                    className="border border-ink-bone/15 bg-ink-surface p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs text-ink-yellow">
                          {c.customer_code} {c.is_walk_in ? "· WALK-IN" : ""}
                        </span>
                        <h3 className="font-display text-xl font-bold uppercase">
                          {c.profiles.full_name}
                        </h3>
                        <p className="font-mono text-xs text-ink-muted">
                          {c.profiles.phone ?? "No phone"} · {c.profiles.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCustomerPatch({
                            action: "reset_password",
                            customerId: c.id,
                          })
                        }
                        className="border border-ink-bone/20 px-2.5 py-1 font-mono text-[11px] uppercase text-ink-bone hover:border-ink-yellow"
                      >
                        Reset Temp Password
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <input
                        id={`customer-admin-notes-${c.id}`}
                        name={`adminNotes-${c.customer_code}`}
                        type="text"
                        aria-label={`Private admin notes for ${c.profiles.full_name}`}
                        defaultValue={c.admin_notes ?? ""}
                        onChange={(e) =>
                          setNotesByCustomerId((p) => ({
                            ...p,
                            [c.id]: e.target.value,
                          }))
                        }
                        placeholder="Private admin notes (never visible to artists)..."
                        className="min-w-0 flex-1 border border-ink-bone/20 bg-ink-black px-3 py-2 text-base text-ink-bone sm:py-1.5 sm:text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleCustomerPatch({
                            action: "update_notes",
                            customerId: c.id,
                            adminNotes:
                              notesByCustomerId[c.id] ?? c.admin_notes ?? "",
                          })
                        }
                        className="bg-ink-yellow px-3 py-1.5 font-mono text-xs font-bold uppercase text-ink-black"
                      >
                        Save Notes
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-ink-muted">
                      <span>
                        Appointments: {custAppts.length}
                        {custAppts[0]
                          ? ` · Latest: ${custAppts[0].services.name} (${formatIstDate(custAppts[0].starts_at)})`
                          : ""}
                      </span>
                      {custAppts[0] && (
                        custAppts[0].consent_signed_at ? (
                          <button
                            type="button"
                            onClick={() => setConsentModalApptId(custAppts[0].id)}
                            className="border border-emerald-500/40 px-2 py-0.5 text-[10px] uppercase text-emerald-300 hover:border-ink-yellow"
                          >
                            View Latest Consent
                          </button>
                        ) : (
                          <Link
                            href={`/admin/consent/${custAppts[0].id}`}
                            className="border border-amber-400/40 px-2 py-0.5 text-[10px] uppercase text-amber-200 hover:border-ink-yellow"
                          >
                            Collect Consent
                          </Link>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border border-ink-bone/15 bg-ink-surface p-5 h-fit space-y-4">
            <h2 className="font-display text-2xl font-bold uppercase text-ink-yellow">
              Walk-In Customer Account
            </h2>
            <p className="text-xs text-ink-muted">
              Generates a permanent Customer ID and a one-time temporary password that must
              be changed on first login.
            </p>
            <form onSubmit={handleCreateWalkIn} className="space-y-3">
              <input
                id="walkin-full-name"
                name="fullName"
                type="text"
                required
                aria-label="Walk-in customer full name"
                placeholder="Full Name"
                value={walkInName}
                onChange={(e) => setWalkInName(e.target.value)}
                className="w-full border border-ink-bone/20 bg-ink-black px-3 py-2 text-base text-ink-bone sm:text-sm"
              />
              <input
                id="walkin-email"
                name="email"
                type="email"
                required
                aria-label="Walk-in customer email"
                placeholder="Email"
                value={walkInEmail}
                onChange={(e) => setWalkInEmail(e.target.value)}
                className="w-full border border-ink-bone/20 bg-ink-black px-3 py-2 text-base text-ink-bone sm:text-sm"
              />
              <input
                id="walkin-phone"
                name="phone"
                type="tel"
                required
                aria-label="Walk-in customer phone"
                placeholder="Phone (e.g. 9876543210)"
                value={walkInPhone}
                onChange={(e) => setWalkInPhone(e.target.value)}
                className="w-full border border-ink-bone/20 bg-ink-black px-3 py-2 text-base text-ink-bone sm:text-sm"
              />
              <textarea
                id="walkin-notes"
                name="adminNotes"
                rows={2}
                aria-label="Walk-in optional admin notes"
                placeholder="Optional admin notes"
                value={walkInNotes}
                onChange={(e) => setWalkInNotes(e.target.value)}
                className="w-full border border-ink-bone/20 bg-ink-black px-3 py-2 text-base text-ink-bone sm:text-xs"
              />
              <button
                type="submit"
                className="w-full bg-ink-yellow py-2.5 font-mono text-xs font-bold uppercase text-ink-black"
              >
                Create Walk-In Account
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: ARTISTS & TIME-OFF */}
      {tab === "artists" && (
        <div className="space-y-8">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-bold uppercase">
                Artists ({artists.length})
              </h2>
              {artists.map((ar) => (
                <div
                  key={ar.id}
                  className="border border-ink-bone/15 bg-ink-surface p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs text-ink-yellow">
                        {ar.artist_code} · {ar.is_active ? "ACTIVE" : "INACTIVE"}
                      </span>
                      <h3 className="font-display text-xl font-bold uppercase">
                        {ar.display_name} — {ar.role_title}
                      </h3>
                      <p className="font-mono text-xs text-ink-muted">
                        {ar.profiles.email} · {ar.specialties.join(", ")}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleArtistPatch({
                            action: "reset_password",
                            artistId: ar.id,
                          })
                        }
                        className="border border-ink-bone/25 px-2.5 py-1 font-mono text-[11px] uppercase text-ink-bone"
                      >
                        Reset Password
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleArtistPatch({
                            action: "toggle_active",
                            artistId: ar.id,
                            isActive: !ar.is_active,
                          })
                        }
                        className="border border-ink-bone/25 px-2.5 py-1 font-mono text-[11px] uppercase text-ink-yellow"
                      >
                        {ar.is_active ? "Deactivate" : "Reactivate"}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="border border-ink-bone/15 bg-ink-surface p-5 space-y-3 h-fit">
              <h2 className="font-display text-2xl font-bold uppercase text-ink-yellow">
                Add Artist Account
              </h2>
              <form onSubmit={handleAddArtist} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Display Name"
                  value={newArtistName}
                  onChange={(e) => setNewArtistName(e.target.value)}
                  className="w-full border border-ink-bone/20 bg-ink-black px-3 py-2 text-sm text-ink-bone"
                />
                <input
                  type="email"
                  required
                  placeholder="Artist Email"
                  value={newArtistEmail}
                  onChange={(e) => setNewArtistEmail(e.target.value)}
                  className="w-full border border-ink-bone/20 bg-ink-black px-3 py-2 text-sm text-ink-bone"
                />
                <input
                  type="tel"
                  placeholder="Phone (optional)"
                  value={newArtistPhone}
                  onChange={(e) => setNewArtistPhone(e.target.value)}
                  className="w-full border border-ink-bone/20 bg-ink-black px-3 py-2 text-sm text-ink-bone"
                />
                <input
                  type="text"
                  required
                  placeholder="Role title"
                  value={newArtistTitle}
                  onChange={(e) => setNewArtistTitle(e.target.value)}
                  className="w-full border border-ink-bone/20 bg-ink-black px-3 py-2 text-sm text-ink-bone"
                />
                <input
                  type="text"
                  required
                  placeholder="Specialties (comma-separated)"
                  value={newArtistSpecs}
                  onChange={(e) => setNewArtistSpecs(e.target.value)}
                  className="w-full border border-ink-bone/20 bg-ink-black px-3 py-2 text-sm text-ink-bone"
                />
                <div className="flex flex-wrap gap-3 text-xs">
                  {studios.map((st) => (
                    <label key={st.id} className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={newArtistStudioIds.includes(st.id)}
                        onChange={(e) =>
                          setNewArtistStudioIds((prev) =>
                            e.target.checked
                              ? [...prev, st.id]
                              : prev.filter((id) => id !== st.id)
                          )
                        }
                      />
                      {st.city}
                    </label>
                  ))}
                </div>
                <button
                  type="submit"
                  className="w-full bg-ink-yellow py-2.5 font-mono text-xs font-bold uppercase text-ink-black"
                >
                  Create Artist (BD-A-XX)
                </button>
              </form>
            </div>
          </div>

          {/* Working hours editor */}
          <div className="border border-ink-bone/15 bg-ink-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold uppercase">
                Artist Working Hours (IST)
              </h2>
              <div className="flex gap-2">
                <select
                  value={whArtistId}
                  onChange={(e) => setWhArtistId(e.target.value)}
                  className="border border-ink-bone/20 bg-ink-black px-3 py-1.5 text-xs text-ink-bone"
                >
                  {artists.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.display_name}
                    </option>
                  ))}
                </select>
                <select
                  value={whStudioId}
                  onChange={(e) => setWhStudioId(e.target.value)}
                  className="border border-ink-bone/20 bg-ink-black px-3 py-1.5 text-xs text-ink-bone"
                >
                  {studios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.city}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-7">
              {WEEKDAYS.map((day) => {
                const row = workingHours.find(
                  (w) =>
                    w.artist_id === whArtistId &&
                    w.studio_id === whStudioId &&
                    w.day_of_week === day.num
                );
                const isWorking = row?.is_working ?? false;
                const start = (row?.start_time ?? "11:00").slice(0, 5);
                const end = (row?.end_time ?? "20:00").slice(0, 5);

                return (
                  <div
                    key={day.num}
                    className="border border-ink-bone/15 bg-ink-black p-3 space-y-2 text-xs"
                  >
                    <p className="font-mono font-bold text-ink-yellow">{day.label}</p>
                    <p className="font-mono text-[11px] text-ink-muted">
                      {isWorking ? `${start} – ${end}` : "Off"}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        handleArtistPatch({
                          action: "update_working_hours",
                          artistId: whArtistId,
                          studioId: whStudioId,
                          dayOfWeek: day.num,
                          startTime: start,
                          endTime: end,
                          isWorking: !isWorking,
                        })
                      }
                      className="w-full border border-ink-bone/25 py-1 font-mono text-[10px] uppercase hover:border-ink-yellow"
                    >
                      Toggle {isWorking ? "Off" : "On"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Holiday / Time-Off Approval */}
          <div className="border border-ink-bone/15 bg-ink-surface p-5 space-y-3">
            <h2 className="font-display text-2xl font-bold uppercase">
              Holiday &amp; Time-Off Requests ({timeOffs.length})
            </h2>
            <div className="divide-y divide-ink-bone/10">
              {timeOffs.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-ink-bone">
                      {t.artists.display_name} ({t.artists.artist_code}) ·{" "}
                      <span className="text-ink-yellow uppercase">{t.status}</span>
                    </p>
                    <p className="font-mono text-ink-muted">
                      {formatIstDateTime(t.starts_at)} → {formatIstDateTime(t.ends_at)}
                    </p>
                    {t.reason && <p className="text-ink-bone/80">{t.reason}</p>}
                  </div>
                  {t.status === "pending" && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleTimeOffReview(t.id, "approved")}
                        className="bg-ink-yellow px-3 py-1 font-mono font-bold uppercase text-ink-black"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTimeOffReview(t.id, "rejected")}
                        className="border border-red-500/40 px-3 py-1 font-mono uppercase text-red-200"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: STUDIOS, SERVICES & GALLERY */}
      {tab === "studio_gallery" && (
        <div className="space-y-8">
          <div className="grid gap-6 lg:grid-cols-2">
            {studios.map((st) => (
              <StudioEditorCard
                key={st.id}
                studio={st}
                onSave={handleStudioUpdate}
              />
            ))}
          </div>

          <div className="border border-ink-bone/15 bg-ink-surface p-5 space-y-4">
            <h2 className="font-display text-2xl font-bold uppercase">
              Services &amp; Default Durations
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {services.map((sv) => (
                <div
                  key={sv.id}
                  className="border border-ink-bone/15 bg-ink-black p-3 space-y-2 text-xs"
                >
                  <p className="font-display text-lg font-bold uppercase">{sv.name}</p>
                  <p className="font-mono text-ink-muted">
                    Default: {sv.default_duration_minutes} min ·{" "}
                    {sv.is_active ? "Active" : "Hidden"}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleServiceUpdate(
                          sv,
                          sv.default_duration_minutes + 30,
                          sv.is_active
                        )
                      }
                      className="border border-ink-bone/25 px-2 py-1 font-mono text-[10px]"
                    >
                      +30m
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleServiceUpdate(
                          sv,
                          sv.default_duration_minutes,
                          !sv.is_active
                        )
                      }
                      className="border border-ink-bone/25 px-2 py-1 font-mono text-[10px] text-ink-yellow"
                    >
                      {sv.is_active ? "Disable" : "Enable"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Public Gallery Manager */}
          <div className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleGalleryUpload}
              className="border border-ink-bone/15 bg-ink-surface p-5 space-y-3"
            >
              <h2 className="font-display text-2xl font-bold uppercase flex items-center gap-2 text-ink-yellow">
                <ImagePlus className="h-5 w-5" />
                Add Approved Work to Gallery
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={galArtistId}
                  onChange={(e) => setGalArtistId(e.target.value)}
                  className="border border-ink-bone/20 bg-ink-black px-3 py-2 text-xs text-ink-bone"
                >
                  {artists.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.display_name}
                    </option>
                  ))}
                </select>
                <select
                  value={galServiceId}
                  onChange={(e) => setGalServiceId(e.target.value)}
                  className="border border-ink-bone/20 bg-ink-black px-3 py-2 text-xs text-ink-bone"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                placeholder="Caption (optional)"
                value={galCaption}
                onChange={(e) => setGalCaption(e.target.value)}
                className="w-full border border-ink-bone/20 bg-ink-black px-3 py-2 text-sm text-ink-bone"
              />
              <div>
                <label className="block font-mono text-[11px] uppercase text-ink-muted">
                  Finished Tattoo Photo (required)
                </label>
                <input
                  type="file"
                  required
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setGalPhoto(e.target.files?.[0] ?? null)}
                  className="mt-1 block w-full text-xs text-ink-muted"
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] uppercase text-ink-muted">
                  Stencil Outline Photo (optional, for stencil-to-photo reveal)
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setGalStencil(e.target.files?.[0] ?? null)}
                  className="mt-1 block w-full text-xs text-ink-muted"
                />
              </div>
              <button
                type="submit"
                className="bg-ink-yellow px-4 py-2 font-mono text-xs font-bold uppercase text-ink-black"
              >
                Publish to Gallery
              </button>
            </form>

            <div className="border border-ink-bone/15 bg-ink-surface p-5 space-y-3">
              <h2 className="font-display text-2xl font-bold uppercase">
                Consent-Granted Work Photos &amp; Media
              </h2>
              <div className="max-h-80 overflow-y-auto divide-y divide-ink-bone/10">
                {mediaRows
                  .filter((m) => ["gallery_tattoo", "work_photo"].includes(m.kind))
                  .map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-mono text-ink-bone">
                          {m.kind} · {m.caption || m.storage_path.slice(-24)}
                        </p>
                        <p className="font-mono text-[10px] text-ink-muted">
                          Consent: {m.customer_consent_granted ? "Yes" : "No"} ·{" "}
                          {m.is_public ? "Public" : "Private"}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!m.is_public && !m.customer_consent_granted}
                        onClick={() => toggleMediaPublic(m.id, !m.is_public)}
                        className="border border-ink-bone/25 px-2.5 py-1 font-mono text-[10px] uppercase text-ink-yellow disabled:opacity-40"
                      >
                        {m.is_public ? "Make Private" : "Publish"}
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: REPORTS & AUDIT LOG */}
      {tab === "reports_audit" && (
        <div className="space-y-8">
          <section className="grid gap-4 sm:grid-cols-3">
            <div className="border border-ink-bone/15 bg-ink-surface p-4">
              <p className="font-mono text-xs uppercase text-ink-muted">Total Bookings</p>
              <p className="mt-1 font-display text-4xl font-extrabold">
                {reports.totalBookings}
              </p>
            </div>
            <div className="border border-ink-bone/15 bg-ink-surface p-4">
              <p className="font-mono text-xs uppercase text-ink-muted">Completed Work</p>
              <p className="mt-1 font-display text-4xl font-extrabold">
                {reports.completedCount}
              </p>
            </div>
            <div className="border border-ink-bone/15 bg-ink-surface p-4">
              <p className="font-mono text-xs uppercase text-ink-muted">Total Revenue</p>
              <p className="mt-1 font-display text-4xl font-extrabold text-ink-yellow">
                ₹{reports.totalRevenue.toLocaleString("en-IN")}
              </p>
            </div>
          </section>

          <section className="border border-ink-bone/15 bg-ink-surface p-5 space-y-3">
            <h2 className="font-display text-2xl font-bold uppercase">
              Per-Artist Breakdown
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {reports.byArtist.map((row) => (
                <div
                  key={row.artistCode}
                  className="border border-ink-bone/15 bg-ink-black p-4 flex items-center justify-between text-sm"
                >
                  <div>
                    <p className="font-mono text-xs text-ink-yellow">{row.artistCode}</p>
                    <p className="font-bold">{row.displayName}</p>
                    <p className="font-mono text-xs text-ink-muted">
                      {row.bookings} bookings · {row.completed} completed
                    </p>
                  </div>
                  <p className="font-mono text-lg font-bold">
                    ₹{row.revenue.toLocaleString("en-IN")}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="border border-ink-bone/15 bg-ink-surface p-5 space-y-3">
            <h2 className="font-display text-2xl font-bold uppercase flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-ink-yellow" />
              Appointment Audit Log ({auditLogs.length})
            </h2>
            <div className="max-h-96 overflow-y-auto divide-y divide-ink-bone/10">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-ink-yellow">
                      {log.action} · {log.table_name}
                    </span>
                    <span className="font-mono text-ink-muted">
                      {formatIstDateTime(log.created_at)}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-ink-muted">
                    Record: {log.record_id} · Actor role: {log.actor_role ?? "system"}
                    {log.reason ? ` · Reason: ${log.reason}` : ""}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      <AdminConsentModal
        appointmentId={consentModalApptId}
        onClose={() => setConsentModalApptId(null)}
      />
    </div>
  );
}

function StudioEditorCard({
  studio,
  onSave,
}: {
  studio: StudioRow;
  onSave: (studio: StudioRow, hours: StudioHoursMap, phone: string) => void;
}) {
  const [phone, setPhone] = useState(studio.phone ?? "");
  const [hours, setHours] = useState<StudioHoursMap>(studio.hours);

  return (
    <div className="border border-ink-bone/15 bg-ink-surface p-5 space-y-4">
      <div>
        <h3 className="font-display text-2xl font-bold uppercase text-ink-yellow">
          {studio.name}
        </h3>
        <p className="text-xs text-ink-muted">{studio.address}</p>
      </div>

      <div>
        <label
          htmlFor={`studio-phone-${studio.id}`}
          className="block font-mono text-[11px] uppercase text-ink-muted"
        >
          Studio Phone(s)
        </label>
        <input
          id={`studio-phone-${studio.id}`}
          type="text"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="93130 22010 / 88662 74149"
          className="mt-1 w-full border border-ink-bone/20 bg-ink-black px-3 py-2 font-mono text-xs text-ink-bone"
        />
      </div>

      <div className="space-y-2">
        {WEEKDAYS.map((d) => {
          const dayVal = hours[d.key] ?? {
            open: "11:00",
            close: "20:00",
            closed: false,
          };
          return (
            <div
              key={d.key}
              className="flex flex-wrap items-center gap-2 text-xs font-mono"
            >
              <span className="w-10 text-ink-yellow">{d.label}</span>
              <input
                type="time"
                value={dayVal.open}
                disabled={dayVal.closed}
                onChange={(e) =>
                  setHours((prev) => ({
                    ...prev,
                    [d.key]: { ...dayVal, open: e.target.value },
                  }))
                }
                className="border border-ink-bone/20 bg-ink-black px-2 py-1 text-ink-bone disabled:opacity-40"
              />
              <span>to</span>
              <input
                type="time"
                value={dayVal.close}
                disabled={dayVal.closed}
                onChange={(e) =>
                  setHours((prev) => ({
                    ...prev,
                    [d.key]: { ...dayVal, close: e.target.value },
                  }))
                }
                className="border border-ink-bone/20 bg-ink-black px-2 py-1 text-ink-bone disabled:opacity-40"
              />
              <label className="inline-flex items-center gap-1 ml-auto">
                <input
                  type="checkbox"
                  checked={dayVal.closed}
                  onChange={(e) =>
                    setHours((prev) => ({
                      ...prev,
                      [d.key]: { ...dayVal, closed: e.target.checked },
                    }))
                  }
                />
                Closed
              </label>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onSave(studio, hours, phone)}
        className="bg-ink-yellow px-4 py-2 font-mono text-xs font-bold uppercase text-ink-black"
      >
        Save {studio.city} Hours
      </button>
    </div>
  );
}
