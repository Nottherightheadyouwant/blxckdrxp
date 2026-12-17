import React from "react";

interface AssetPlaceholderProps {
  label: string;
  sublabel?: string;
  aspectClass?: string;
  variant?: "dark" | "stencil";
}

export function AssetPlaceholder({
  label,
  sublabel,
  aspectClass = "aspect-[4/5]",
  variant = "dark",
}: AssetPlaceholderProps) {
  const isStencil = variant === "stencil";

  return (
    <div
      className={`relative flex w-full flex-col items-center justify-center overflow-hidden border p-6 text-center ${aspectClass} ${
        isStencil
          ? "stencil-paper-grid border-ink-black/25 bg-ink-bone text-ink-black"
          : "stencil-paper-grid border-ink-bone/15 bg-ink-surface text-ink-bone"
      }`}
    >
      <div className="mb-2 inline-block border border-current/30 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-widest opacity-80">
        Asset Placeholder
      </div>
      <p className="font-display text-xl font-bold uppercase tracking-tight">
        {label}
      </p>
      {sublabel && (
        <p className="mt-1.5 max-w-xs font-mono text-[11px] opacity-70">
          {sublabel}
        </p>
      )}
    </div>
  );
}
