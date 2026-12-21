"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ExternalLink, Printer, X } from "lucide-react";
import { formatIstDateTime } from "@/lib/time/ist";
import type { ConsentRecordDetail } from "@/lib/data/consent";

interface AdminConsentModalProps {
  appointmentId: string | null;
  onClose: () => void;
}

export function AdminConsentModal({
  appointmentId,
  onClose,
}: AdminConsentModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<ConsentRecordDetail | null>(null);

  useEffect(() => {
    if (!appointmentId) {
      setDetail(null);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(`/api/consent/${appointmentId}`, { cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json()) as {
          error?: string;
          consent?: ConsentRecordDetail;
        };
        if (!res.ok || !body.consent) {
          throw new Error(body.error || "Failed to load consent record.");
        }
        if (!cancelled) {
          setDetail(body.consent);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load consent.");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [appointmentId]);

  if (!appointmentId) return null;

  const medicalNotes =
    typeof detail?.consentDeclarations?.medicalNotes === "string"
      ? detail.consentDeclarations.medicalNotes
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Customer Signed Consent Record"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-black/85 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto border border-ink-yellow/50 bg-ink-surface p-4 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-ink-bone/15 pb-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-widest text-ink-yellow">
              Pre-Visit Consent &amp; Risk Waiver
            </p>
            <h3 className="font-display text-2xl font-extrabold uppercase">
              {detail ? `${detail.customerName} (${detail.customerCode})` : "Loading Record..."}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close consent modal"
            className="border border-ink-bone/25 p-1.5 text-ink-bone hover:border-ink-yellow"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading && (
          <p className="font-mono text-xs text-ink-muted">
            Loading signed consent details...
          </p>
        )}

        {error && (
          <div className="border border-red-500/40 bg-red-950/40 p-3 font-mono text-xs text-red-200">
            {error}
          </div>
        )}

        {detail && !loading && (
          <div className="space-y-4">
            <div className="grid gap-3 border border-ink-bone/15 bg-ink-black p-4 font-mono text-xs sm:grid-cols-2">
              <div>
                <span className="block text-ink-muted">Signed Name</span>
                <strong className="text-ink-bone">
                  {detail.consentSignatureName ?? "Pending"}
                </strong>
              </div>
              <div>
                <span className="block text-ink-muted">Signed At (IST)</span>
                <strong className="text-ink-yellow">
                  {detail.consentSignedAt
                    ? formatIstDateTime(detail.consentSignedAt)
                    : "Not signed yet"}
                </strong>
              </div>
              <div>
                <span className="block text-ink-muted">Session</span>
                <span>
                  {detail.serviceName} · {detail.artistName}
                </span>
              </div>
              <div>
                <span className="block text-ink-muted">Studio &amp; Slot</span>
                <span>
                  {detail.studioName} · {formatIstDateTime(detail.startsAtIso)}
                </span>
              </div>
              <div>
                <span className="block text-ink-muted">Form Version</span>
                <span>{detail.consentVersion ?? "—"}</span>
              </div>
              <div>
                <span className="block text-ink-muted">Recorded Client IP</span>
                <span>{detail.consentIp ?? "—"}</span>
              </div>
            </div>

            {detail.consentSignedAt ? (
              <>
                <div className="border border-ink-bone/15 bg-ink-black p-4 space-y-2 text-xs">
                  <p className="font-mono uppercase text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    All 5 Mandatory Risks &amp; Health Acknowledgments Accepted
                  </p>
                  <p className="text-ink-muted">
                    Allergies / Medical Notes:{" "}
                    <span className="text-ink-bone">
                      {medicalNotes || "None disclosed"}
                    </span>
                  </p>
                </div>

                {detail.consentSignatureData && (
                  <div>
                    <p className="mb-1.5 font-mono text-xs uppercase text-ink-muted">
                      Handwritten Signature
                    </p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={detail.consentSignatureData}
                      alt={`Signature of ${detail.consentSignatureName ?? detail.customerName}`}
                      className="h-28 w-auto border border-ink-bone/25 bg-ink-bone p-1"
                    />
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-2">
                  <Link
                    href={`/admin/consent/${detail.appointmentId}`}
                    className="inline-flex items-center gap-1.5 bg-ink-yellow px-4 py-2 font-mono text-xs font-bold uppercase text-ink-black hover:bg-ink-yellow-deep"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Full Printable Waiver
                  </Link>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 border border-ink-bone/25 px-4 py-2 font-mono text-xs uppercase text-ink-bone hover:border-ink-yellow"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/admin/consent/${detail.appointmentId}`}
                  className="inline-flex items-center gap-1.5 bg-ink-yellow px-4 py-2 font-mono text-xs font-bold uppercase text-ink-black hover:bg-ink-yellow-deep"
                >
                  Collect Consent on This Device
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
