"use client";

import React, { useState } from "react";
import type { DeletionStatus } from "@/types/database";

interface DeletionRequestFormProps {
  currentStatus: DeletionStatus;
  requestedAt: string | null;
}

export function DeletionRequestForm({
  currentStatus,
  requestedAt,
}: DeletionRequestFormProps) {
  const [status, setStatus] = useState<DeletionStatus>(currentStatus);
  const [reason, setReason] = useState("");
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (status === "requested") {
    return (
      <div className="border border-ink-yellow/40 bg-ink-black p-4 text-sm">
        <p className="font-mono text-xs uppercase tracking-wider text-ink-yellow">
          Deletion Request Pending
        </p>
        <p className="mt-1 text-ink-bone/85">
          Your DPDP account deletion request was recorded
          {requestedAt ? ` on ${new Date(requestedAt).toLocaleDateString("en-IN")}` : ""}.
          Our studio administrator will process it and confirm via email.
        </p>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/customer/deletion-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, confirmPhrase }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not submit deletion request.");
        setSubmitting(false);
        return;
      }
      setStatus("requested");
    } catch {
      setError("Network error submitting request.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 border border-ink-bone/15 bg-ink-black p-4">
      <div>
        <label
          htmlFor="deletion-reason"
          className="block font-mono text-xs uppercase tracking-wider text-ink-muted"
        >
          Reason for deletion request
        </label>
        <textarea
          id="deletion-reason"
          required
          minLength={5}
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Please delete my personal profile and booking data..."
          className="mt-1.5 w-full border border-ink-bone/20 bg-ink-surface px-3 py-2 text-sm text-ink-bone focus:border-ink-yellow focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="confirm-phrase"
          className="block font-mono text-xs uppercase tracking-wider text-ink-muted"
        >
          Type <span className="text-ink-yellow">DELETE MY ACCOUNT</span> to confirm
        </label>
        <input
          id="confirm-phrase"
          type="text"
          required
          value={confirmPhrase}
          onChange={(e) => setConfirmPhrase(e.target.value)}
          placeholder="DELETE MY ACCOUNT"
          className="mt-1.5 w-full border border-ink-bone/20 bg-ink-surface px-3 py-2 font-mono text-sm text-ink-bone focus:border-ink-yellow focus:outline-none"
        />
      </div>

      {error && (
        <p role="alert" className="text-xs text-red-300">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="border border-red-500/50 bg-red-950/40 px-4 py-2 font-mono text-xs uppercase tracking-wider text-red-200 hover:bg-red-900/50 disabled:opacity-50"
      >
        {submitting ? "Submitting..." : "Submit DPDP Deletion Request"}
      </button>
    </form>
  );
}
