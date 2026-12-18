"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Clock, Trash2 } from "lucide-react";
import { formatIstDateTime } from "@/lib/time/ist";
import { useCrmRealtime } from "@/hooks/useCrmRealtime";
import type { ArtistSnapshot } from "@/lib/data/crm-snapshots";
import { PrivateMediaButton } from "./PrivateMediaButton";
import { FeedbackBanner, type FeedbackState } from "./FeedbackBanner";
import { LiveSyncBar } from "./LiveSyncBar";

const ARTIST_REALTIME_TABLES = ["appointments", "time_off", "work_records", "media"];

interface ArtistDashboardProps extends ArtistSnapshot {
  artistCode: string;
}

export function ArtistDashboard({
  artistCode,
  appointments: initialAppointments,
  customerCards: initialCustomerCards,
  workRecords: initialWorkRecords,
  timeOffs: initialTimeOffs,
  studios: initialStudios,
  mediaItems: initialMediaItems,
}: ArtistDashboardProps) {
  const initialSnapshot = useMemo<ArtistSnapshot>(
    () => ({
      appointments: initialAppointments,
      customerCards: initialCustomerCards,
      workRecords: initialWorkRecords,
      timeOffs: initialTimeOffs,
      studios: initialStudios,
      mediaItems: initialMediaItems,
    }),
    [
      initialAppointments,
      initialCustomerCards,
      initialWorkRecords,
      initialTimeOffs,
      initialStudios,
      initialMediaItems,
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
  } = useCrmRealtime<ArtistSnapshot>({
    role: "artist",
    initialData: initialSnapshot,
    tables: ARTIST_REALTIME_TABLES,
    pollIntervalMs: 4000,
    getChangeSummary: (prev, next) => {
      if (next.appointments.length > prev.appointments.length) {
        return "New appointment assigned to your calendar.";
      }
      const prevSigned = prev.appointments.filter((a) => a.consent_signed_at).length;
      const nextSigned = next.appointments.filter((a) => a.consent_signed_at).length;
      if (nextSigned > prevSigned) {
        return "Customer consent signed for an upcoming session.";
      }
      return "Your schedule or time-off status updated.";
    },
  });

  const {
    appointments,
    customerCards,
    workRecords,
    timeOffs,
    studios,
    mediaItems,
  } = snapshot;
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [durationMinutes, setDurationMinutes] = useState(90);
  const [amountInr, setAmountInr] = useState(0);
  const [artistNotes, setArtistNotes] = useState("");
  const [publicConsent, setPublicConsent] = useState(false);
  const [publishToGallery, setPublishToGallery] = useState(false);
  const [galleryCaption, setGalleryCaption] = useState("");
  const [photos, setPhotos] = useState<FileList | null>(null);
  const [savingWork, setSavingWork] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  // Time-off state
  const [toStudioId, setToStudioId] = useState("");
  const [toStartDate, setToStartDate] = useState("");
  const [toStartTime, setToStartTime] = useState("11:00");
  const [toEndDate, setToEndDate] = useState("");
  const [toEndTime, setToEndTime] = useState("20:00");
  const [toReason, setToReason] = useState("");
  const [savingTimeOff, setSavingTimeOff] = useState(false);

  const customerById = new Map(customerCards.map((c) => [c.customer_id, c]));

  const loggedAppointmentIds = new Set(workRecords.map((w) => w.appointment_id));
  const activeAppointments = appointments.filter(
    (a) =>
      ["pending", "accepted", "reschedule_proposed"].includes(a.status) ||
      (a.status === "completed" && !loggedAppointmentIds.has(a.id)) ||
      completingId === a.id
  );

  const totalRevenue = workRecords.reduce(
    (sum, r) => sum + Number(r.amount_inr || 0),
    0
  );
  const totalMinutes = workRecords.reduce(
    (sum, r) => sum + (r.actual_duration_minutes || 0),
    0
  );

  async function handleCompleteSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!completingId) return;
    setSavingWork(true);
    setFeedback(null);

    const formData = new FormData();
    formData.append(
      "payload",
      JSON.stringify({
        appointmentId: completingId,
        actualDurationMinutes: Number(durationMinutes),
        amountInr: Number(amountInr),
        artistNotes,
        customerPublicConsent: publicConsent,
        publishToPublicGallery: publicConsent && publishToGallery,
        galleryCaption: galleryCaption.trim() || undefined,
      })
    );

    if (photos) {
      Array.from(photos).forEach((f) => formData.append("photos", f));
    }

    try {
      const res = await fetch("/api/artist/work-records", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        error?: string;
        publishedToGalleryCount?: number;
      };
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Could not complete work record.",
        });
      } else {
        setFeedback({
          type: "success",
          text:
            data.publishedToGalleryCount && data.publishedToGalleryCount > 0
              ? `Work record saved and ${data.publishedToGalleryCount} photo(s) published to your public gallery.`
              : "Work record saved.",
        });
        setCompletingId(null);
        setArtistNotes("");
        setGalleryCaption("");
        setPublishToGallery(false);
        setPhotos(null);
        await syncNow();
      }
    } catch {
      setFeedback({ type: "error", text: "Network error." });
    } finally {
      setSavingWork(false);
    }
  }

  async function handleTimeOffSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSavingTimeOff(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/artist/time-off", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studioId: toStudioId || null,
          startDate: toStartDate,
          startTime: toStartTime,
          endDate: toEndDate,
          endTime: toEndTime,
          reason: toReason,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Could not submit time-off request.",
        });
      } else {
        setFeedback({
          type: "success",
          text: "Holiday / block-time request submitted for admin approval.",
        });
        setToReason("");
        await syncNow();
      }
    } catch {
      setFeedback({ type: "error", text: "Network error." });
    } finally {
      setSavingTimeOff(false);
    }
  }

  async function deleteTimeOff(id: string) {
    const res = await fetch("/api/artist/time-off", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      setFeedback({ type: "success", text: "Time-off request withdrawn." });
      await syncNow();
    } else {
      setFeedback({ type: "error", text: "Could not withdraw time-off request." });
    }
  }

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

      {/* Artist Stats */}
      <section className="grid gap-4 sm:grid-cols-4">
        <div className="border border-ink-bone/15 bg-ink-surface p-4">
          <p className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
            Artist ID
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-ink-yellow">
            {artistCode}
          </p>
        </div>
        <div className="border border-ink-bone/15 bg-ink-surface p-4">
          <p className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
            Active Schedule
          </p>
          <p className="mt-1 font-display text-3xl font-extrabold">
            {activeAppointments.length}
          </p>
        </div>
        <div className="border border-ink-bone/15 bg-ink-surface p-4">
          <p className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
            Completed Pieces
          </p>
          <p className="mt-1 font-display text-3xl font-extrabold">
            {workRecords.length}
          </p>
        </div>
        <div className="border border-ink-bone/15 bg-ink-surface p-4">
          <p className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
            Work Totals
          </p>
          <p className="mt-1 font-mono text-xl font-bold text-ink-bone">
            ₹{totalRevenue.toLocaleString("en-IN")}
          </p>
          <p className="font-mono text-[11px] text-ink-muted">
            {Math.round((totalMinutes / 60) * 10) / 10} hrs logged
          </p>
        </div>
      </section>

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* Own Appointments */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold uppercase tracking-tight">
          Your Appointments ({activeAppointments.length})
        </h2>

        {activeAppointments.length === 0 ? (
          <div className="border border-ink-bone/15 bg-ink-surface p-6 text-sm text-ink-muted">
            No upcoming appointments assigned to you.
          </div>
        ) : (
          <div className="grid gap-4">
            {activeAppointments.map((appt) => {
              const cust = customerById.get(appt.customer_id);
              const refs = mediaItems.filter(
                (m) => m.appointment_id === appt.id && m.kind === "reference"
              );

              return (
                <article
                  key={appt.id}
                  className="border border-ink-bone/15 bg-ink-surface p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="border border-ink-yellow/40 bg-ink-black px-2 py-0.5 font-mono text-[11px] uppercase text-ink-yellow">
                          {appt.status.replace("_", " ")}
                        </span>
                        <span
                          className={`border px-2 py-0.5 font-mono text-[11px] uppercase ${appt.consent_signed_at
                              ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-300"
                              : "border-amber-400/50 bg-amber-950/40 text-amber-200"
                            }`}
                        >
                          {appt.consent_signed_at
                            ? "Consent Signed"
                            : "Consent Pending"}
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-2xl font-bold uppercase">
                        {appt.services.name} · {cust?.full_name ?? "Client"} (
                        {cust?.customer_code ?? "—"})
                      </h3>
                      <p className="font-mono text-xs text-ink-muted">
                        {formatIstDateTime(appt.starts_at)} · {appt.duration_minutes} min ·{" "}
                        {appt.studios.name}
                        {cust?.phone ? ` · Phone: ${cust.phone}` : ""}
                      </p>
                    </div>

                    {(appt.status === "accepted" || appt.status === "completed") && (
                      <button
                        type="button"
                        onClick={() => {
                          setCompletingId(appt.id);
                          setDurationMinutes(appt.duration_minutes);
                          setAmountInr(0);
                          setArtistNotes("");
                          setPublicConsent(false);
                          setPublishToGallery(false);
                          setGalleryCaption("");
                          setPhotos(null);
                        }}
                        className="inline-flex items-center gap-1.5 bg-ink-yellow px-4 py-2 font-mono text-xs font-bold uppercase text-ink-black hover:bg-ink-yellow-deep"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {appt.status === "completed"
                          ? "Add Session Notes / ₹ / Photos"
                          : "Mark Completed / Log Work"}
                      </button>
                    )}
                  </div>

                  <p className="text-sm text-ink-bone/85">
                    <strong className="text-ink-muted">Idea:</strong> {appt.idea_description} ·{" "}
                    <strong className="text-ink-muted">Placement:</strong> {appt.placement} ·{" "}
                    <strong className="text-ink-muted">Size:</strong> {appt.approximate_size}
                  </p>

                  {typeof appt.consent_health_declarations?.medicalNotes === "string" &&
                    appt.consent_health_declarations.medicalNotes.trim() !== "" && (
                      <p className="border border-ink-yellow/30 bg-ink-black px-3 py-2 font-mono text-xs text-ink-yellow">
                        Disclosed medical/allergy note:{" "}
                        {appt.consent_health_declarations.medicalNotes}
                      </p>
                    )}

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

                  {completingId === appt.id && (
                    <form
                      onSubmit={handleCompleteSubmit}
                      className="mt-3 space-y-3 border border-ink-yellow/50 bg-ink-black p-4"
                    >
                      <p className="font-mono text-xs uppercase tracking-wider text-ink-yellow">
                        Log Completed Session
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`duration-${appt.id}`}
                            className="block font-mono text-[11px] uppercase text-ink-muted"
                          >
                            Actual Duration (minutes)
                          </label>
                          <input
                            id={`duration-${appt.id}`}
                            name="actualDurationMinutes"
                            type="number"
                            min={10}
                            max={720}
                            required
                            value={durationMinutes}
                            onChange={(e) => setDurationMinutes(Number(e.target.value))}
                            className="mt-1 w-full border border-ink-bone/20 bg-ink-surface px-3 py-2 font-mono text-sm text-ink-bone"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`amount-${appt.id}`}
                            className="block font-mono text-[11px] uppercase text-ink-muted"
                          >
                            Amount (INR ₹)
                          </label>
                          <input
                            id={`amount-${appt.id}`}
                            name="amountInr"
                            type="number"
                            min={0}
                            step="50"
                            required
                            value={amountInr}
                            onChange={(e) => setAmountInr(Number(e.target.value))}
                            className="mt-1 w-full border border-ink-bone/20 bg-ink-surface px-3 py-2 font-mono text-sm text-ink-bone"
                          />
                        </div>
                      </div>
                      <div>
                        <label
                          htmlFor={`notes-${appt.id}`}
                          className="block font-mono text-[11px] uppercase text-ink-muted"
                        >
                          Session Notes
                        </label>
                        <textarea
                          id={`notes-${appt.id}`}
                          name="artistNotes"
                          rows={2}
                          value={artistNotes}
                          onChange={(e) => setArtistNotes(e.target.value)}
                          placeholder="Needle grouping, pigment notes, healing advice..."
                          className="mt-1 w-full border border-ink-bone/20 bg-ink-surface px-3 py-2 text-sm text-ink-bone"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`photos-${appt.id}`}
                          className="block font-mono text-[11px] uppercase text-ink-muted"
                        >
                          Finished Photos (JPEG/PNG/WebP)
                        </label>
                        <input
                          id={`photos-${appt.id}`}
                          name="photos"
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => setPhotos(e.target.files)}
                          className="mt-1 block w-full text-xs text-ink-muted file:mr-3 file:border-0 file:bg-ink-yellow file:px-3 file:py-1.5 file:font-mono file:text-xs file:font-bold file:text-ink-black"
                        />
                      </div>
                      <label className="flex items-center gap-2 text-xs text-ink-bone">
                        <input
                          id={`consent-${appt.id}`}
                          name="customerPublicConsent"
                          type="checkbox"
                          checked={publicConsent}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setPublicConsent(checked);
                            if (!checked) setPublishToGallery(false);
                          }}
                          className="accent-ink-yellow"
                        />
                        Customer explicitly agreed to public gallery display
                      </label>
                      {publicConsent && (
                        <div className="space-y-2 border border-ink-yellow/35 bg-ink-surface p-3">
                          <label className="flex items-center gap-2 text-xs font-medium text-ink-yellow">
                            <input
                              id={`gallery-publish-${appt.id}`}
                              name="publishToPublicGallery"
                              type="checkbox"
                              checked={publishToGallery}
                              onChange={(e) => setPublishToGallery(e.target.checked)}
                              className="accent-ink-yellow"
                            />
                            Feature uploaded photo(s) on the public gallery under my artist profile ({artistCode})
                          </label>
                          {publishToGallery && (
                            <input
                              type="text"
                              value={galleryCaption}
                              onChange={(e) => setGalleryCaption(e.target.value)}
                              placeholder="Optional public gallery caption..."
                              maxLength={240}
                              className="w-full border border-ink-bone/20 bg-ink-black px-3 py-1.5 text-xs text-ink-bone"
                            />
                          )}
                        </div>
                      )}
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={savingWork}
                          className="bg-ink-yellow px-4 py-2 font-mono text-xs font-bold uppercase text-ink-black"
                        >
                          {savingWork ? "Saving..." : "Save Work Record"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCompletingId(null)}
                          className="border border-ink-bone/25 px-4 py-2 font-mono text-xs uppercase text-ink-bone"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Time Off & Work History */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="border border-ink-bone/15 bg-ink-surface p-5 space-y-4">
          <h2 className="font-display text-2xl font-bold uppercase flex items-center gap-2">
            <Clock className="h-5 w-5 text-ink-yellow" />
            Request Holiday / Block Time (IST)
          </h2>

          <form onSubmit={handleTimeOffSubmit} className="space-y-3">
            <div>
              <label
                htmlFor="to-studio"
                className="block font-mono text-[11px] uppercase text-ink-muted"
              >
                Studio (optional — leave blank for all studios)
              </label>
              <select
                id="to-studio"
                name="studioId"
                value={toStudioId}
                onChange={(e) => setToStudioId(e.target.value)}
                className="mt-1 w-full border border-ink-bone/20 bg-ink-black px-3 py-2 text-sm text-ink-bone"
              >
                <option value="">All studios</option>
                {studios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="to-start-date"
                  className="block font-mono text-[11px] uppercase text-ink-muted"
                >
                  Start Date
                </label>
                <input
                  id="to-start-date"
                  name="startDate"
                  type="date"
                  required
                  value={toStartDate}
                  onChange={(e) => setToStartDate(e.target.value)}
                  className="mt-1 w-full border border-ink-bone/20 bg-ink-black px-2.5 py-2 font-mono text-xs text-ink-bone"
                />
              </div>
              <div>
                <label
                  htmlFor="to-start-time"
                  className="block font-mono text-[11px] uppercase text-ink-muted"
                >
                  Start Time
                </label>
                <input
                  id="to-start-time"
                  name="startTime"
                  type="time"
                  required
                  value={toStartTime}
                  onChange={(e) => setToStartTime(e.target.value)}
                  className="mt-1 w-full border border-ink-bone/20 bg-ink-black px-2.5 py-2 font-mono text-xs text-ink-bone"
                />
              </div>
              <div>
                <label
                  htmlFor="to-end-date"
                  className="block font-mono text-[11px] uppercase text-ink-muted"
                >
                  End Date
                </label>
                <input
                  id="to-end-date"
                  name="endDate"
                  type="date"
                  required
                  value={toEndDate}
                  onChange={(e) => setToEndDate(e.target.value)}
                  className="mt-1 w-full border border-ink-bone/20 bg-ink-black px-2.5 py-2 font-mono text-xs text-ink-bone"
                />
              </div>
              <div>
                <label
                  htmlFor="to-end-time"
                  className="block font-mono text-[11px] uppercase text-ink-muted"
                >
                  End Time
                </label>
                <input
                  id="to-end-time"
                  name="endTime"
                  type="time"
                  required
                  value={toEndTime}
                  onChange={(e) => setToEndTime(e.target.value)}
                  className="mt-1 w-full border border-ink-bone/20 bg-ink-black px-2.5 py-2 font-mono text-xs text-ink-bone"
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="to-reason"
                className="block font-mono text-[11px] uppercase text-ink-muted"
              >
                Reason
              </label>
              <input
                id="to-reason"
                name="reason"
                type="text"
                required
                minLength={3}
                value={toReason}
                onChange={(e) => setToReason(e.target.value)}
                placeholder="Personal leave, convention, equipment prep..."
                className="mt-1 w-full border border-ink-bone/20 bg-ink-black px-3 py-2 text-sm text-ink-bone"
              />
            </div>
            <button
              type="submit"
              disabled={savingTimeOff}
              className="bg-ink-yellow px-4 py-2 font-mono text-xs font-bold uppercase text-ink-black"
            >
              {savingTimeOff ? "Submitting..." : "Submit Time-Off Request"}
            </button>
          </form>

          {timeOffs.length > 0 && (
            <div className="divide-y divide-ink-bone/10 border-t border-ink-bone/15 pt-3">
              {timeOffs.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                  <div>
                    <p className="font-mono text-ink-bone">
                      {formatIstDateTime(t.starts_at)} → {formatIstDateTime(t.ends_at)}
                    </p>
                    <p className="text-ink-muted">
                      {t.reason} · <span className="uppercase text-ink-yellow">{t.status}</span>
                    </p>
                  </div>
                  {t.status === "pending" && (
                    <button
                      type="button"
                      onClick={() => deleteTimeOff(t.id)}
                      aria-label="Withdraw request"
                      className="text-ink-muted hover:text-red-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border border-ink-bone/15 bg-ink-surface p-5 space-y-4">
          <h2 className="font-display text-2xl font-bold uppercase">
            Your Completed Work History
          </h2>
          {workRecords.length === 0 ? (
            <p className="text-sm text-ink-muted">No completed work records yet.</p>
          ) : (
            <div className="divide-y divide-ink-bone/10">
              {workRecords.map((wr) => {
                const cust = customerById.get(wr.customer_id);
                const photos = mediaItems.filter(
                  (m) => m.work_record_id === wr.id && m.kind === "work_photo"
                );
                return (
                  <div key={wr.id} className="py-3 space-y-2 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <strong>
                        {wr.services.name} · {cust?.customer_code ?? "Client"}
                      </strong>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setCompletingId(wr.appointment_id);
                            setDurationMinutes(wr.actual_duration_minutes);
                            setAmountInr(Number(wr.amount_inr || 0));
                            setArtistNotes(wr.artist_notes ?? "");
                            setPublicConsent(wr.customer_public_consent);
                            setPublishToGallery(false);
                            setGalleryCaption("");
                            setPhotos(null);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="border border-ink-bone/25 px-2 py-0.5 font-mono text-[10px] uppercase text-ink-bone hover:border-ink-yellow hover:text-ink-yellow"
                        >
                          Edit / Add Photos
                        </button>
                        <span className="font-mono text-ink-yellow">
                          ₹{Number(wr.amount_inr).toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>
                    <p className="font-mono text-xs text-ink-muted">
                      {formatIstDateTime(wr.completed_at)} · {wr.actual_duration_minutes} min ·{" "}
                      {wr.customer_public_consent ? "Public consent: Yes" : "Private only"}
                    </p>
                    {wr.artist_notes && (
                      <p className="text-xs text-ink-bone/80">{wr.artist_notes}</p>
                    )}
                    {photos.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {photos.map((p, idx) => (
                          <PrivateMediaButton
                            key={p.id}
                            mediaId={p.id}
                            label={`Photo #${idx + 1}`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
