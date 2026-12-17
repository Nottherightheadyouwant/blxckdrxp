"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, Upload } from "lucide-react";
import { getIstTodayString } from "@/lib/time/ist";
import type {
  PublicArtist,
  PublicService,
  PublicStudio,
} from "@/lib/data/public-catalog";

interface BookingWizardProps {
  studios: PublicStudio[];
  artists: PublicArtist[];
  services: PublicService[];
  initialStudioSlug?: string;
  initialArtistSlug?: string;
  initialServiceSlug?: string;
  isLiveDb: boolean;
  loggedInCustomer?: {
    fullName: string;
    email: string;
    phone: string | null;
    customerCode: string | null;
  } | null;
}

interface SlotOption {
  time: string;
  startsAtIso: string;
  endsAtIso: string;
}

export function BookingWizard({
  studios,
  artists,
  services,
  initialStudioSlug,
  initialArtistSlug,
  initialServiceSlug,
  isLiveDb,
  loggedInCustomer,
}: BookingWizardProps) {
  const defaultStudio =
    studios.find((s) => s.slug === initialStudioSlug) ?? studios[0];
  const defaultArtist = artists.find((a) => a.slug === initialArtistSlug);
  const defaultService =
    services.find((sv) => sv.slug === initialServiceSlug) ?? services[0];

  const [studioId, setStudioId] = useState(defaultStudio?.id ?? "");
  const [artistId, setArtistId] = useState(defaultArtist?.id ?? "no_preference");
  const [serviceId, setServiceId] = useState(defaultService?.id ?? "");
  const [ideaDescription, setIdeaDescription] = useState("");
  const [placement, setPlacement] = useState("");
  const [approximateSize, setApproximateSize] = useState("");
  const [referenceFiles, setReferenceFiles] = useState<File[]>([]);
  const [date, setDate] = useState(getIstTodayString());
  const [slots, setSlots] = useState<SlotOption[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotTime, setSlotTime] = useState("");

  const [fullName, setFullName] = useState(loggedInCustomer?.fullName ?? "");
  const [email, setEmail] = useState(loggedInCustomer?.email ?? "");
  const [phone, setPhone] = useState(loggedInCustomer?.phone ?? "");
  const [password, setPassword] = useState("");
  const [is18Plus, setIs18Plus] = useState(false);
  const [dpdpConsent, setDpdpConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    appointmentId: string;
    customerCode: string;
    studioName: string;
    artistName: string;
    startsAtIso: string;
  } | null>(null);

  const eligibleArtists = artists.filter(
    (a) => a.studioIds.length === 0 || a.studioIds.includes(studioId)
  );

  useEffect(() => {
    if (!isLiveDb || !studioId || !serviceId || !date) {
      setSlots([]);
      return;
    }

    let cancelled = false;
    setLoadingSlots(true);
    setSlotTime("");

    fetch(
      `/api/availability?studioId=${encodeURIComponent(
        studioId
      )}&artistId=${encodeURIComponent(artistId)}&serviceId=${encodeURIComponent(
        serviceId
      )}&date=${encodeURIComponent(date)}`
    )
      .then((res) => res.json())
      .then((data: { slots?: SlotOption[] }) => {
        if (!cancelled) {
          setSlots(data.slots ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) setSlots([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isLiveDb, studioId, artistId, serviceId, date]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const payload = {
      studioId,
      artistId,
      serviceId,
      date,
      slotTime,
      ideaDescription,
      placement,
      approximateSize,
      fullName,
      email,
      phone,
      password: loggedInCustomer ? undefined : password,
      is18PlusConfirmed: is18Plus,
      dpdpConsent,
    };

    const formData = new FormData();
    formData.append("payload", JSON.stringify(payload));
    referenceFiles.slice(0, 4).forEach((file) => {
      formData.append("references", file);
    });

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        error?: string;
        appointmentId?: string;
        customerCode?: string;
        studioName?: string;
        artistName?: string;
        startsAtIso?: string;
      };

      if (!res.ok) {
        setError(data.error || "Could not submit booking request.");
        setSubmitting(false);
        return;
      }

      setConfirmation({
        appointmentId: data.appointmentId ?? "",
        customerCode: data.customerCode ?? "",
        studioName: data.studioName ?? "",
        artistName: data.artistName ?? "",
        startsAtIso: data.startsAtIso ?? "",
      });
    } catch {
      setError("Network error while submitting booking.");
      setSubmitting(false);
    }
  }

  if (confirmation) {
    return (
      <div className="border border-ink-yellow bg-ink-surface p-6 sm:p-10 space-y-5">
        <div className="inline-flex items-center gap-2 bg-ink-yellow px-3 py-1 font-mono text-xs font-bold uppercase text-ink-black">
          <CheckCircle2 className="h-4 w-4" />
          Slot Held · Pending Confirmation
        </div>

        <h2 className="font-display text-4xl font-extrabold uppercase">
          Request Received
        </h2>

        <div className="border border-ink-bone/15 bg-ink-black p-5 font-mono text-sm space-y-2">
          <p>
            Customer ID:{" "}
            <strong className="text-ink-yellow">{confirmation.customerCode}</strong>
          </p>
          <p>Studio: {confirmation.studioName}</p>
          <p>Artist: {confirmation.artistName}</p>
          <p>
            Requested Time:{" "}
            {new Date(confirmation.startsAtIso).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
              dateStyle: "medium",
              timeStyle: "short",
            })}{" "}
            IST
          </p>
        </div>

        <p className="text-sm text-ink-muted">
          Your selected slot is held while our studio administrator reviews your
          request. Before visiting the studio, please review and sign the digital
          Risk &amp; Consent Form below.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {confirmation.appointmentId && (
            <Link
              href={`/customer/consent/${confirmation.appointmentId}`}
              className="bg-ink-yellow px-6 py-3.5 text-center font-display text-lg font-extrabold uppercase text-ink-black hover:bg-ink-yellow-deep"
            >
              Sign Pre-Visit Consent &amp; Risk Waiver
            </Link>
          )}
          <Link
            href="/customer"
            className="border border-ink-yellow/50 px-6 py-3.5 text-center font-display text-lg font-bold uppercase text-ink-yellow hover:bg-ink-black"
          >
            Open Customer Portal
          </Link>
          <Link
            href="/"
            className="border border-ink-bone/25 px-6 py-3.5 text-center font-display text-lg font-bold uppercase text-ink-bone"
          >
            Return Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {!isLiveDb && (
        <div className="border border-ink-yellow/50 bg-ink-surface p-4 font-mono text-xs text-ink-yellow">
          Supabase environment variables are not connected yet. Connect Supabase and
          run the migration + seed to enable live slot availability and bookings.
        </div>
      )}

      {/* Step 1: Studio */}
      <fieldset className="border border-ink-bone/15 bg-ink-surface p-5 sm:p-6 space-y-4">
        <legend className="px-2 font-mono text-xs uppercase tracking-widest text-ink-yellow">
          01 · Studio Location
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {studios.map((s) => (
            <label
              key={s.id}
              className={`cursor-pointer border p-4 transition ${
                studioId === s.id
                  ? "border-ink-yellow bg-ink-black"
                  : "border-ink-bone/15 bg-ink-black/40 hover:border-ink-bone/40"
              }`}
            >
              <input
                type="radio"
                name="studio"
                value={s.id}
                checked={studioId === s.id}
                onChange={() => setStudioId(s.id)}
                className="sr-only"
              />
              <p className="font-display text-xl font-bold uppercase text-ink-yellow">
                {s.city}
              </p>
              <p className="mt-1 text-xs text-ink-bone/80">{s.address}</p>
            </label>
          ))}
        </div>
      </fieldset>

      {/* Step 2: Artist & Service */}
      <div className="grid gap-6 lg:grid-cols-2">
        <fieldset className="border border-ink-bone/15 bg-ink-surface p-5 sm:p-6 space-y-3">
          <legend className="px-2 font-mono text-xs uppercase tracking-widest text-ink-yellow">
            02 · Artist
          </legend>
          <div className="space-y-2.5">
            <label
              className={`block cursor-pointer border p-3 ${
                artistId === "no_preference"
                  ? "border-ink-yellow bg-ink-black"
                  : "border-ink-bone/15 bg-ink-black/40"
              }`}
            >
              <input
                type="radio"
                name="artist"
                value="no_preference"
                checked={artistId === "no_preference"}
                onChange={() => setArtistId("no_preference")}
                className="sr-only"
              />
              <p className="font-display text-lg font-bold uppercase">
                No Preference
              </p>
              <p className="text-xs text-ink-muted">
                Shows all free studio slots across available artists.
              </p>
            </label>

            {eligibleArtists.map((a) => (
              <label
                key={a.id}
                className={`block cursor-pointer border p-3 ${
                  artistId === a.id
                    ? "border-ink-yellow bg-ink-black"
                    : "border-ink-bone/15 bg-ink-black/40"
                }`}
              >
                <input
                  type="radio"
                  name="artist"
                  value={a.id}
                  checked={artistId === a.id}
                  onChange={() => setArtistId(a.id)}
                  className="sr-only"
                />
                <p className="font-display text-lg font-bold uppercase">
                  {a.displayName}{" "}
                  <span className="font-mono text-xs text-ink-yellow">
                    ({a.roleTitle})
                  </span>
                </p>
                <p className="font-mono text-[11px] text-ink-muted">
                  {a.specialties.join(" · ")}
                </p>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="border border-ink-bone/15 bg-ink-surface p-5 sm:p-6 space-y-3">
          <legend className="px-2 font-mono text-xs uppercase tracking-widest text-ink-yellow">
            03 · Service
          </legend>
          <div className="grid grid-cols-2 gap-2.5">
            {services.map((sv) => (
              <label
                key={sv.id}
                className={`cursor-pointer border p-3 ${
                  serviceId === sv.id
                    ? "border-ink-yellow bg-ink-black"
                    : "border-ink-bone/15 bg-ink-black/40"
                }`}
              >
                <input
                  type="radio"
                  name="service"
                  value={sv.id}
                  checked={serviceId === sv.id}
                  onChange={() => setServiceId(sv.id)}
                  className="sr-only"
                />
                <p className="font-display text-base font-bold uppercase">
                  {sv.name}
                </p>
                <p className="font-mono text-[10px] text-ink-muted">
                  ~{sv.defaultDurationMinutes} min
                </p>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {/* Step 3: Idea & References */}
      <fieldset className="border border-ink-bone/15 bg-ink-surface p-5 sm:p-6 space-y-4">
        <legend className="px-2 font-mono text-xs uppercase tracking-widest text-ink-yellow">
          04 · Piece Details &amp; References
        </legend>

        <div>
          <label
            htmlFor="idea"
            className="block font-mono text-xs uppercase text-ink-muted"
          >
            Idea Description
          </label>
          <textarea
            id="idea"
            name="ideaDescription"
            required
            minLength={10}
            rows={3}
            value={ideaDescription}
            onChange={(e) => setIdeaDescription(e.target.value)}
            placeholder="Describe style, subject, lettering, or cover-up details..."
            className="mt-1.5 w-full border border-ink-bone/20 bg-ink-black px-3.5 py-2.5 text-base text-ink-bone focus:border-ink-yellow focus:outline-none sm:text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="placement"
              className="block font-mono text-xs uppercase text-ink-muted"
            >
              Body Placement
            </label>
            <input
              id="placement"
              name="placement"
              type="text"
              required
              value={placement}
              onChange={(e) => setPlacement(e.target.value)}
              placeholder="e.g. Inner forearm, upper back, helix"
              className="mt-1.5 w-full border border-ink-bone/20 bg-ink-black px-3.5 py-2.5 text-base text-ink-bone focus:border-ink-yellow focus:outline-none sm:text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="size"
              className="block font-mono text-xs uppercase text-ink-muted"
            >
              Approximate Size
            </label>
            <input
              id="size"
              name="approximateSize"
              type="text"
              required
              value={approximateSize}
              onChange={(e) => setApproximateSize(e.target.value)}
              placeholder="e.g. 4 x 3 inches"
              className="mt-1.5 w-full border border-ink-bone/20 bg-ink-black px-3.5 py-2.5 text-base text-ink-bone focus:border-ink-yellow focus:outline-none sm:text-sm"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="references"
            className="flex items-center gap-2 font-mono text-xs uppercase text-ink-muted"
          >
            <Upload className="h-3.5 w-3.5 text-ink-yellow" />
            Reference Images (optional, max 4 files, JPEG/PNG/WebP, 5 MB each — stored privately)
          </label>
          <input
            id="references"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) =>
              setReferenceFiles(Array.from(e.target.files ?? []).slice(0, 4))
            }
            className="mt-2 block w-full text-xs text-ink-muted file:mr-3 file:border-0 file:bg-ink-yellow file:px-3 py-1.5 file:font-mono file:text-xs file:font-bold file:text-ink-black"
          />
        </div>
      </fieldset>

      {/* Step 4: Date & Free IST Slot */}
      <fieldset className="border border-ink-bone/15 bg-ink-surface p-5 sm:p-6 space-y-4">
        <legend className="px-2 font-mono text-xs uppercase tracking-widest text-ink-yellow">
          05 · Date &amp; Available Slot (Asia/Kolkata IST)
        </legend>

        <div className="max-w-xs">
          <label
            htmlFor="booking-date"
            className="block font-mono text-xs uppercase text-ink-muted"
          >
            Preferred Date (IST)
          </label>
          <input
            id="booking-date"
            type="date"
            required
            min={getIstTodayString()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1.5 w-full border border-ink-bone/20 bg-ink-black px-3.5 py-2.5 font-mono text-sm text-ink-bone"
          />
        </div>

        <div>
          <p className="font-mono text-xs uppercase text-ink-muted mb-2 flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-ink-yellow" />
            Free Slots
          </p>
          {loadingSlots ? (
            <p className="font-mono text-xs text-ink-muted">
              Checking studio &amp; artist availability...
            </p>
          ) : slots.length === 0 ? (
            <p className="border border-ink-bone/15 bg-ink-black p-3 font-mono text-xs text-ink-muted">
              No free slots on this date for the selected studio/artist. Try another
              date or select &ldquo;No Preference&rdquo;.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6">
              {slots.map((s) => (
                <button
                  key={s.time}
                  type="button"
                  onClick={() => setSlotTime(s.time)}
                  className={`min-h-[44px] border py-2 font-mono text-xs transition ${
                    slotTime === s.time
                      ? "border-ink-yellow bg-ink-yellow font-bold text-ink-black"
                      : "border-ink-bone/20 bg-ink-black text-ink-bone hover:border-ink-yellow"
                  }`}
                >
                  {s.time} IST
                </button>
              ))}
            </div>
          )}
        </div>
      </fieldset>

      {/* Step 5: Contact, Account Password & Consents */}
      <fieldset className="border border-ink-bone/15 bg-ink-surface p-5 sm:p-6 space-y-4">
        <legend className="px-2 font-mono text-xs uppercase tracking-widest text-ink-yellow">
          06 · Contact Details &amp; Consent
        </legend>

        {loggedInCustomer ? (
          <div className="border border-ink-yellow/40 bg-ink-black p-3 font-mono text-xs text-ink-bone">
            Booking as logged-in customer{" "}
            <strong className="text-ink-yellow">
              {loggedInCustomer.fullName} ({loggedInCustomer.customerCode})
            </strong>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="fullName"
                className="block font-mono text-xs uppercase text-ink-muted"
              >
                Full Name
              </label>
              <input
                id="fullName"
                name="fullName"
                type="text"
                autoComplete="name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 w-full border border-ink-bone/20 bg-ink-black px-3.5 py-2.5 text-base text-ink-bone sm:text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="phone"
                className="block font-mono text-xs uppercase text-ink-muted"
              >
                Phone Number
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 9876543210"
                className="mt-1.5 w-full border border-ink-bone/20 bg-ink-black px-3.5 py-2.5 text-base text-ink-bone sm:text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="email"
                className="block font-mono text-xs uppercase text-ink-muted"
              >
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full border border-ink-bone/20 bg-ink-black px-3.5 py-2.5 text-base text-ink-bone sm:text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="password"
                className="block font-mono text-xs uppercase text-ink-muted"
              >
                Create Portal Password (min 8 chars)
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full border border-ink-bone/20 bg-ink-black px-3.5 py-2.5 text-base text-ink-bone sm:text-sm"
              />
            </div>
          </div>
        )}

        <div className="space-y-2.5 pt-2">
          <label className="flex items-start gap-2.5 text-sm text-ink-bone">
            <input
              type="checkbox"
              required
              checked={is18Plus}
              onChange={(e) => setIs18Plus(e.target.checked)}
              className="mt-1 accent-ink-yellow"
            />
            <span>I confirm that I am 18 years of age or older.</span>
          </label>

          <label className="flex items-start gap-2.5 text-sm text-ink-bone">
            <input
              type="checkbox"
              required
              checked={dpdpConsent}
              onChange={(e) => setDpdpConsent(e.target.checked)}
              className="mt-1 accent-ink-yellow"
            />
            <span>
              I consent to Black Drop Tattoo Art storing my booking details and
              reference images in accordance with the{" "}
              <Link href="/privacy" className="text-ink-yellow underline">
                Privacy Policy (DPDP Act)
              </Link>
              .
            </span>
          </label>
        </div>
      </fieldset>

      {error && (
        <div
          role="alert"
          className="border border-red-500/40 bg-red-950/40 px-4 py-3 text-sm text-red-200"
        >
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting || !slotTime || !isLiveDb}
        className="w-full bg-ink-yellow py-4 font-display text-xl font-extrabold uppercase tracking-wider text-ink-black transition hover:bg-ink-yellow-deep disabled:opacity-40"
      >
        {submitting ? "Reserving Slot..." : "Request Appointment"}
      </button>
    </form>
  );
}
