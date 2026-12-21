"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, ShieldAlert, Sparkles } from "lucide-react";
import { formatIstDateTime } from "@/lib/time/ist";
import { useCrmRealtime } from "@/hooks/useCrmRealtime";
import type { CustomerSnapshot } from "@/lib/data/crm-snapshots";
import { PrivateMediaButton } from "./PrivateMediaButton";
import { FeedbackBanner, type FeedbackState } from "./FeedbackBanner";
import { LiveSyncBar } from "./LiveSyncBar";
import { DeletionRequestForm } from "@/components/privacy/DeletionRequestForm";
import type { ProfileRow } from "@/types/database";

const CUSTOMER_REALTIME_TABLES = ["appointments", "work_records", "media"];

interface CustomerDashboardProps extends CustomerSnapshot {
  profile: ProfileRow;
  customerCode: string;
}

const AFTERCARE_STEPS = [
  "Keep the protective wrap on only for the duration advised by your artist at the studio.",
  "Wash gently with lukewarm water and mild, fragrance-free soap using clean hands. Pat dry with a clean tissue.",
  "Apply a thin layer of studio-recommended aftercare balm; avoid over-moisturizing.",
  "Do not pick, scratch, or soak in pools, tubs, or direct harsh sunlight during healing.",
  "Contact Black Drop Tattoo Art at blackdroptattooart@gmail.com if you have any healing questions.",
];

export function CustomerDashboard({
  profile,
  customerCode,
  appointments: initialAppointments,
  workRecords: initialWorkRecords,
  referenceMedia: initialReferenceMedia,
  workMedia: initialWorkMedia,
}: CustomerDashboardProps) {
  const initialSnapshot = useMemo<CustomerSnapshot>(
    () => ({
      appointments: initialAppointments,
      workRecords: initialWorkRecords,
      referenceMedia: initialReferenceMedia,
      workMedia: initialWorkMedia,
    }),
    [
      initialAppointments,
      initialWorkRecords,
      initialReferenceMedia,
      initialWorkMedia,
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
  } = useCrmRealtime<CustomerSnapshot>({
    role: "customer",
    initialData: initialSnapshot,
    tables: CUSTOMER_REALTIME_TABLES,
    pollIntervalMs: 4000,
    getChangeSummary: () => "Your appointment status or studio history updated.",
  });

  const { appointments, workRecords, referenceMedia, workMedia } = snapshot;

  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [cancelReasonById, setCancelReasonById] = useState<Record<string, string>>({});
  const [reschedDateById, setReschedDateById] = useState<Record<string, string>>({});
  const [reschedTimeById, setReschedTimeById] = useState<Record<string, string>>({});

  async function runAction(payload: Record<string, unknown>, id: string) {
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await fetch("/api/customer/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Action failed." });
      } else {
        setFeedback({ type: "success", text: "Appointment updated." });
        await syncNow();
      }
    } catch {
      setFeedback({ type: "error", text: "Network error." });
    } finally {
      setBusyId(null);
    }
  }

  const upcoming = appointments.filter((a) =>
    ["pending", "accepted", "reschedule_proposed"].includes(a.status)
  );
  const past = appointments.filter((a) =>
    ["completed", "cancelled", "no_show"].includes(a.status)
  );

  return (
    <div className="space-y-8">
      <LiveSyncBar
        realtimeStatus={realtimeStatus}
        lastSyncedAt={lastSyncedAt}
        isSyncing={isSyncing}
        onSyncNow={() => syncNow()}
        liveNotice={liveNotice}
        onDismissNotice={dismissNotice}
      />

      {/* Identity & Quick Action */}
      <section className="grid gap-4 border border-ink-bone/15 bg-ink-surface p-5 sm:grid-cols-3 sm:items-center">
        <div className="sm:col-span-2">
          <p className="font-mono text-xs uppercase tracking-widest text-ink-yellow">
            Customer Profile
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold uppercase tracking-tight">
            {profile.full_name}
          </h1>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs text-ink-muted">
            <span>
              ID: <strong className="text-ink-bone">{customerCode}</strong>
            </span>
            <span>Email: {profile.email}</span>
            {profile.phone && <span>Phone: {profile.phone}</span>}
          </div>
        </div>
        <div className="flex sm:justify-end">
          <Link
            href="/book"
            className="inline-flex items-center gap-2 bg-ink-yellow px-5 py-3 font-display text-base font-bold uppercase tracking-wider text-ink-black hover:bg-ink-yellow-deep"
          >
            <Calendar className="h-4 w-4" />
            Book New Session
          </Link>
        </div>
      </section>

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* Upcoming Appointments */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold uppercase tracking-tight">
          Upcoming &amp; Pending Appointments ({upcoming.length})
        </h2>

        {upcoming.length === 0 ? (
          <div className="border border-ink-bone/15 bg-ink-surface p-6 text-sm text-ink-muted">
            No upcoming appointments. Ready for your next piece?{" "}
            <Link href="/book" className="text-ink-yellow underline">
              Book a slot
            </Link>
            .
          </div>
        ) : (
          <div className="grid gap-4">
            {upcoming.map((appt) => {
              const refs = referenceMedia.filter((m) => m.appointment_id === appt.id);
              const hasStarted =
                new Date(appt.starts_at).getTime() <=
                new Date(lastSyncedAt).getTime();
              return (
                <article
                  key={appt.id}
                  className="border border-ink-bone/15 bg-ink-surface p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-block border border-ink-yellow/40 bg-ink-black px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider text-ink-yellow">
                          {appt.status.replace("_", " ")}
                        </span>
                        {appt.consent_signed_at ? (
                          <Link
                            href={`/customer/consent/${appt.id}`}
                            className="inline-block border border-emerald-500/40 bg-emerald-950/30 px-2 py-0.5 font-mono text-[11px] uppercase text-emerald-300"
                          >
                            Consent Signed
                          </Link>
                        ) : (
                          <span className="inline-block border border-amber-400/50 bg-amber-950/40 px-2 py-0.5 font-mono text-[11px] uppercase text-amber-200">
                            Consent Needed Before Visit
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 font-display text-2xl font-bold uppercase">
                        {appt.services.name} · {appt.artists.display_name}
                      </h3>
                      <p className="font-mono text-xs text-ink-muted">
                        {formatIstDateTime(appt.starts_at)} · {appt.studios.name}
                      </p>
                    </div>

                    <Link
                      href={`/customer/consent/${appt.id}`}
                      className={`px-4 py-2 font-mono text-xs font-bold uppercase ${appt.consent_signed_at
                          ? "border border-ink-bone/25 text-ink-bone hover:border-ink-yellow"
                          : "bg-ink-yellow text-ink-black hover:bg-ink-yellow-deep"
                        }`}
                    >
                      {appt.consent_signed_at
                        ? "View Signed Consent"
                        : "Sign Risk & Consent Form"}
                    </Link>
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

                  {appt.status === "reschedule_proposed" &&
                    appt.proposed_starts_at &&
                    !hasStarted && (
                    <div className="border border-ink-yellow bg-ink-black p-4 space-y-3">
                      <p className="font-mono text-xs uppercase tracking-wider text-ink-yellow">
                        Studio Proposed New Time
                      </p>
                      <p className="text-sm font-medium text-ink-bone">
                        Proposed slot: {formatIstDateTime(appt.proposed_starts_at)}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busyId === appt.id}
                          onClick={() =>
                            runAction(
                              { action: "accept_reschedule", appointmentId: appt.id },
                              appt.id
                            )
                          }
                          className="bg-ink-yellow px-4 py-2 font-mono text-xs font-bold uppercase text-ink-black hover:bg-ink-yellow-deep"
                        >
                          Accept New Time
                        </button>
                        <button
                          type="button"
                          disabled={busyId === appt.id}
                          onClick={() =>
                            runAction(
                              {
                                action: "decline_reschedule",
                                appointmentId: appt.id,
                                reason: "Customer declined proposed slot",
                              },
                              appt.id
                            )
                          }
                          className="border border-ink-bone/30 px-4 py-2 font-mono text-xs uppercase text-ink-bone hover:border-ink-yellow"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Reschedule or Cancel controls (locked once scheduled start time passes) */}
                  {hasStarted ? (
                    <div className="border-t border-ink-bone/15 pt-3 font-mono text-xs text-ink-muted">
                      Scheduled appointment time has arrived — cancellation and
                      reschedule requests are closed. Contact the studio if you need
                      assistance.
                    </div>
                  ) : (
                    <div className="grid gap-3 border-t border-ink-bone/15 pt-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                          Request Reschedule (IST)
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="date"
                            value={reschedDateById[appt.id] || ""}
                            onChange={(e) =>
                              setReschedDateById((prev) => ({
                                ...prev,
                                [appt.id]: e.target.value,
                              }))
                            }
                            className="border border-ink-bone/20 bg-ink-black px-2.5 py-1.5 font-mono text-xs text-ink-bone"
                          />
                          <input
                            type="time"
                            value={reschedTimeById[appt.id] || ""}
                            onChange={(e) =>
                              setReschedTimeById((prev) => ({
                                ...prev,
                                [appt.id]: e.target.value,
                              }))
                            }
                            className="border border-ink-bone/20 bg-ink-black px-2.5 py-1.5 font-mono text-xs text-ink-bone"
                          />
                          <button
                            type="button"
                            disabled={
                              busyId === appt.id ||
                              !reschedDateById[appt.id] ||
                              !reschedTimeById[appt.id]
                            }
                            onClick={() =>
                              runAction(
                                {
                                  action: "request_reschedule",
                                  appointmentId: appt.id,
                                  date: reschedDateById[appt.id],
                                  slotTime: reschedTimeById[appt.id],
                                },
                                appt.id
                              )
                            }
                            className="border border-ink-bone/25 px-3 py-1.5 font-mono text-xs uppercase text-ink-bone hover:border-ink-yellow hover:text-ink-yellow disabled:opacity-40"
                          >
                            Request Change
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                          Cancel Appointment
                        </p>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            placeholder="Reason for cancellation"
                            value={cancelReasonById[appt.id] || ""}
                            onChange={(e) =>
                              setCancelReasonById((prev) => ({
                                ...prev,
                                [appt.id]: e.target.value,
                              }))
                            }
                            className="min-w-0 flex-1 border border-ink-bone/20 bg-ink-black px-2.5 py-2 text-base text-ink-bone sm:py-1.5 sm:text-xs"
                          />
                          <button
                            type="button"
                            disabled={
                              busyId === appt.id ||
                              (cancelReasonById[appt.id] || "").trim().length < 3
                            }
                            onClick={() =>
                              runAction(
                                {
                                  action: "cancel",
                                  appointmentId: appt.id,
                                  reason: cancelReasonById[appt.id],
                                },
                                appt.id
                              )
                            }
                            className="min-h-[40px] border border-red-500/40 bg-red-950/40 px-3 py-1.5 font-mono text-xs uppercase text-red-200 hover:bg-red-900/50 disabled:opacity-40 sm:min-h-0"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Tattoo History & Completed Work */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold uppercase tracking-tight flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-ink-yellow" />
          Tattoo &amp; Piercing History ({workRecords.length})
        </h2>

        {workRecords.length === 0 ? (
          <p className="border border-ink-bone/15 bg-ink-surface p-5 text-sm text-ink-muted">
            Completed work records and studio photos will appear here after your session.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {workRecords.map((wr) => {
              const photos = workMedia.filter((m) => m.work_record_id === wr.id);
              return (
                <article
                  key={wr.id}
                  className="border border-ink-bone/15 bg-ink-surface p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl font-bold uppercase">
                      {wr.services.name}
                    </h3>
                    <span className="font-mono text-xs text-ink-yellow">
                      ₹{Number(wr.amount_inr).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <p className="font-mono text-xs text-ink-muted">
                    {formatIstDateTime(wr.completed_at)} · {wr.artists.display_name} ·{" "}
                    {wr.actual_duration_minutes} min
                  </p>
                  {wr.artist_notes && (
                    <p className="text-sm text-ink-bone/85">{wr.artist_notes}</p>
                  )}
                  <p className="font-mono text-[11px] text-ink-muted">
                    Public gallery consent:{" "}
                    {wr.customer_public_consent ? "Granted" : "Private only"}
                  </p>
                  {photos.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {photos.map((p, idx) => (
                        <PrivateMediaButton
                          key={p.id}
                          mediaId={p.id}
                          label={`Session Photo #${idx + 1}`}
                        />
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Past Appointments */}
      {past.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold uppercase tracking-tight text-ink-muted">
            Past Appointments ({past.length})
          </h2>
          <div className="divide-y divide-ink-bone/10 border border-ink-bone/15 bg-ink-surface">
            {past.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-ink-bone">{a.services.name}</span> with{" "}
                  {a.artists.display_name} · {a.studios.city}
                  <p className="font-mono text-[11px] text-ink-muted">
                    {formatIstDateTime(a.starts_at)}
                  </p>
                </div>
                <span className="font-mono uppercase text-ink-muted">
                  {a.status.replace("_", " ")}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Aftercare + DPDP */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="border border-ink-bone/15 bg-ink-surface p-5 space-y-3">
          <h2 className="font-display text-2xl font-bold uppercase text-ink-yellow">
            Aftercare Guide
          </h2>
          <ol className="list-decimal pl-5 space-y-2 text-sm text-ink-bone/85">
            {AFTERCARE_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>

        <div className="border border-ink-bone/15 bg-ink-surface p-5 space-y-3">
          <h2 className="font-display text-2xl font-bold uppercase flex items-center gap-2 text-ink-bone">
            <ShieldAlert className="h-5 w-5 text-ink-yellow" />
            DPDP Privacy &amp; Account Deletion
          </h2>
          <DeletionRequestForm
            currentStatus={profile.deletion_status}
            requestedAt={profile.deletion_requested_at}
          />
        </div>
      </section>
    </div>
  );
}
