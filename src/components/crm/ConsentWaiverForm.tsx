"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eraser, FileCheck2, ShieldAlert } from "lucide-react";
import { formatIstDateTime } from "@/lib/time/ist";

interface ConsentWaiverFormProps {
  appointmentId: string;
  customerName: string;
  customerCode: string;
  serviceName: string;
  artistName: string;
  studioName: string;
  startsAtIso: string;
  existingSignedAt: string | null;
  existingSignatureName: string | null;
  existingSignatureData: string | null;
  existingVersion: string | null;
  existingDeclarations: Record<string, unknown> | null;
}

export function ConsentWaiverForm({
  appointmentId,
  customerName,
  customerCode,
  serviceName,
  artistName,
  studioName,
  startsAtIso,
  existingSignedAt,
  existingSignatureName,
  existingSignatureData,
  existingVersion,
  existingDeclarations,
}: ConsentWaiverFormProps) {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const [hasDrawn, setHasDrawn] = useState(false);
  const [signatureName, setSignatureName] = useState(customerName);
  const [ageAndSobriety, setAgeAndSobriety] = useState(false);
  const [permanence, setPermanence] = useState(false);
  const [medicalRisks, setMedicalRisks] = useState(false);
  const [healthDisclosed, setHealthDisclosed] = useState(false);
  const [aftercareResp, setAftercareResp] = useState(false);
  const [medicalNotes, setMedicalNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || existingSignedAt) return;

    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(rect.width, 280) * ratio;
    canvas.height = 170 * ratio;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.fillStyle = "#EDE6D6";
    ctx.fillRect(0, 0, rect.width, 170);
    ctx.strokeStyle = "#0B0A09";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, [existingSignedAt]);

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    setHasDrawn(true);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  }

  function handlePointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    canvasRef.current?.releasePointerCapture(e.pointerId);
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.fillStyle = "#EDE6D6";
    ctx.fillRect(0, 0, rect.width, 170);
    setHasDrawn(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!hasDrawn || !canvasRef.current) {
      setError("Please draw your signature in the signature box before submitting.");
      return;
    }

    const dataUrl = canvasRef.current.toDataURL("image/png");
    setSubmitting(true);

    try {
      const res = await fetch("/api/customer/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointmentId,
          signatureName,
          signatureDrawingDataUrl: dataUrl,
          ageAndSobrietyConfirmed: ageAndSobriety,
          permanenceAndVariationAccepted: permanence,
          medicalRisksAcknowledged: medicalRisks,
          healthConditionsDisclosed: healthDisclosed,
          aftercareResponsibilityAccepted: aftercareResp,
          medicalNotes,
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not submit signed consent form.");
        setSubmitting(false);
        return;
      }

      router.refresh();
    } catch {
      setError("Network error submitting consent form.");
      setSubmitting(false);
    }
  }

  if (existingSignedAt) {
    const notes =
      typeof existingDeclarations?.medicalNotes === "string"
        ? existingDeclarations.medicalNotes
        : null;

    return (
      <div className="border border-emerald-500/45 bg-ink-surface p-5 sm:p-8 space-y-5">
        <div className="inline-flex items-center gap-2 bg-emerald-500/20 px-3 py-1 font-mono text-xs uppercase tracking-wider text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          Pre-Visit Consent Signed
        </div>

        <h2 className="font-display text-3xl font-extrabold uppercase">
          Signed Risk &amp; Consent Record
        </h2>

        <div className="grid gap-3 border border-ink-bone/15 bg-ink-black p-4 font-mono text-xs sm:grid-cols-2">
          <div>
            <span className="text-ink-muted block">Signed By</span>
            <strong className="text-ink-bone">
              {existingSignatureName} ({customerCode})
            </strong>
          </div>
          <div>
            <span className="text-ink-muted block">Signed At (IST)</span>
            <strong className="text-ink-yellow">
              {formatIstDateTime(existingSignedAt)}
            </strong>
          </div>
          <div>
            <span className="text-ink-muted block">Appointment</span>
            <span>
              {serviceName} with {artistName}
            </span>
          </div>
          <div>
            <span className="text-ink-muted block">Form Version</span>
            <span>{existingVersion ?? "v1"}</span>
          </div>
        </div>

        {notes && (
          <div className="border border-ink-bone/15 bg-ink-black p-4 text-xs">
            <p className="font-mono uppercase text-ink-muted">
              Disclosed Health / Allergy Notes
            </p>
            <p className="mt-1 text-ink-bone">{notes}</p>
          </div>
        )}

        {existingSignatureData && (
          <div>
            <p className="font-mono text-xs uppercase text-ink-muted mb-2">
              Captured Signature
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={existingSignatureData}
              alt="Customer signature"
              className="h-28 w-auto border border-ink-bone/25 bg-ink-bone p-1"
            />
          </div>
        )}

        <Link
          href="/customer"
          className="inline-block bg-ink-yellow px-5 py-3 font-display text-base font-bold uppercase text-ink-black"
        >
          Back to Customer Portal
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="border border-ink-yellow/40 bg-ink-surface p-5 space-y-2">
        <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-ink-yellow">
          <ShieldAlert className="h-4 w-4" />
          Required Before Studio Visit
        </div>
        <h1 className="font-display text-3xl font-extrabold uppercase sm:text-4xl">
          Tattoo &amp; Piercing Risk &amp; Consent Form
        </h1>
        <p className="font-mono text-xs text-ink-muted">
          Client: {customerName} ({customerCode}) · {serviceName} with {artistName} ·{" "}
          {studioName} · {formatIstDateTime(startsAtIso)}
        </p>
      </div>

      {/* Risk & Medical Declarations */}
      <fieldset className="border border-ink-bone/15 bg-ink-surface p-5 sm:p-6 space-y-4">
        <legend className="px-2 font-mono text-xs uppercase tracking-widest text-ink-yellow">
          01 · Risks &amp; Health Acknowledgments
        </legend>

        <label className="flex items-start gap-3 text-sm text-ink-bone cursor-pointer">
          <input
            type="checkbox"
            required
            checked={ageAndSobriety}
            onChange={(e) => setAgeAndSobriety(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-ink-yellow"
          />
          <span>
            <strong>Age &amp; Sobriety:</strong> I confirm that I am at least 18 years
            old, will present valid government photo ID at the studio, and am not under
            the influence of alcohol or non-prescribed drugs.
          </span>
        </label>

        <label className="flex items-start gap-3 text-sm text-ink-bone cursor-pointer">
          <input
            type="checkbox"
            required
            checked={permanence}
            onChange={(e) => setPermanence(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-ink-yellow"
          />
          <span>
            <strong>Permanence &amp; Natural Variation:</strong> I understand that
            tattooing is permanent, skin tone and anatomy affect healed appearance, and I
            have reviewed and approved the final spelling, design, and placement before
            the session begins.
          </span>
        </label>

        <label className="flex items-start gap-3 text-sm text-ink-bone cursor-pointer">
          <input
            type="checkbox"
            required
            checked={medicalRisks}
            onChange={(e) => setMedicalRisks(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-ink-yellow"
          />
          <span>
            <strong>Procedural Risks:</strong> I acknowledge potential risks including
            localized swelling, redness, bruising, lightheadedness, infection if
            aftercare is neglected, allergic reaction to pigments/latex/metal, and
            scarring or keloid formation in predisposed skin.
          </span>
        </label>

        <label className="flex items-start gap-3 text-sm text-ink-bone cursor-pointer">
          <input
            type="checkbox"
            required
            checked={healthDisclosed}
            onChange={(e) => setHealthDisclosed(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-ink-yellow"
          />
          <span>
            <strong>Health Disclosure:</strong> I confirm I have no undisclosed
            conditions that impair healing or clotting (including blood-thinning
            medication, uncontrolled diabetes, active skin infection/eczema/psoriasis at
            the site, immune disorders, or pregnancy/nursing) and will inform my artist
            of any changes before the session.
          </span>
        </label>

        <label className="flex items-start gap-3 text-sm text-ink-bone cursor-pointer">
          <input
            type="checkbox"
            required
            checked={aftercareResp}
            onChange={(e) => setAftercareResp(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-ink-yellow"
          />
          <span>
            <strong>Aftercare Responsibility:</strong> I agree to follow the studio&apos;s
            aftercare guidance and understand that healing outcomes depend heavily on
            proper post-session care.
          </span>
        </label>

        <div>
          <label
            htmlFor="medicalNotes"
            className="block font-mono text-xs uppercase text-ink-muted"
          >
            Allergies, Medications, or Skin Conditions (optional)
          </label>
          <textarea
            id="medicalNotes"
            rows={2}
            value={medicalNotes}
            onChange={(e) => setMedicalNotes(e.target.value)}
            placeholder="List any known allergies (latex, adhesives, metals), medications, or write 'None'..."
            className="mt-1.5 w-full border border-ink-bone/20 bg-ink-black px-3.5 py-2.5 text-sm text-ink-bone focus:border-ink-yellow focus:outline-none"
          />
        </div>
      </fieldset>

      {/* Signature Pad */}
      <fieldset className="border border-ink-bone/15 bg-ink-surface p-5 sm:p-6 space-y-4">
        <legend className="px-2 font-mono text-xs uppercase tracking-widest text-ink-yellow">
          02 · Digital Signature
        </legend>

        <div>
          <label
            htmlFor="signatureName"
            className="block font-mono text-xs uppercase text-ink-muted"
          >
            Full Legal Name (Typed Signature)
          </label>
          <input
            id="signatureName"
            type="text"
            required
            minLength={2}
            value={signatureName}
            onChange={(e) => setSignatureName(e.target.value)}
            className="mt-1.5 w-full border border-ink-bone/20 bg-ink-black px-3.5 py-2.5 text-sm text-ink-bone focus:border-ink-yellow focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-mono text-xs uppercase text-ink-muted">
              Draw Signature (Finger, Stylus, or Mouse)
            </span>
            <button
              type="button"
              onClick={clearCanvas}
              className="inline-flex items-center gap-1 border border-ink-bone/25 px-2.5 py-1 font-mono text-[11px] uppercase text-ink-bone hover:border-ink-yellow"
            >
              <Eraser className="h-3 w-3" />
              Clear
            </button>
          </div>
          <canvas
            ref={canvasRef}
            role="img"
            aria-label="Signature drawing pad"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ touchAction: "none" }}
            className="h-[170px] w-full cursor-crosshair border-2 border-ink-yellow/60 bg-ink-bone"
          />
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

      <div className="border border-ink-bone/15 bg-ink-black p-4 text-xs leading-relaxed text-ink-muted">
        <strong className="text-ink-bone">Legal &amp; Studio Notice:</strong> Black Drop
        Tattoo Art is a non-medical tattoo and body-piercing studio. If you have any
        chronic medical condition, consult a physician prior to your appointment.
        Submitting this form records a timestamped electronic signature under the
        Information Technology Act, 2000 (India) and our{" "}
        <Link href="/privacy" className="text-ink-yellow underline">
          DPDP Privacy Policy
        </Link>
        .
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 bg-ink-yellow px-6 py-3 font-display text-xl font-extrabold uppercase tracking-wider text-ink-black hover:bg-ink-yellow-deep disabled:opacity-50"
        >
          <FileCheck2 className="h-5 w-5" />
          {submitting ? "Saving Signed Waiver..." : "Sign & Submit Consent Form"}
        </button>
        <Link
          href="/customer"
          className="inline-flex min-h-[48px] items-center justify-center border border-ink-bone/25 px-6 py-3 font-mono text-xs uppercase text-ink-bone hover:border-ink-yellow"
        >
          Back
        </Link>
      </div>
    </form>
  );
}
