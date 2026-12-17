"use client";

import React from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

export interface FeedbackState {
  type: "success" | "error";
  text: string;
}

export function FeedbackBanner({
  feedback,
  onDismiss,
}: {
  feedback: FeedbackState | null;
  onDismiss?: () => void;
}) {
  if (!feedback) return null;
  const isError = feedback.type === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      className={`flex items-start justify-between gap-3 border px-4 py-3 font-mono text-xs ${
        isError
          ? "border-red-500/50 bg-red-950/40 text-red-200"
          : "border-emerald-500/50 bg-emerald-950/35 text-emerald-200"
      }`}
    >
      <div className="flex items-start gap-2">
        {isError ? (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
        ) : (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
        )}
        <span>{feedback.text}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="shrink-0 opacity-70 hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
