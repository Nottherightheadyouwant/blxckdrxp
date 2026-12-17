"use client";

import React, { useState } from "react";
import { ExternalLink, Image as ImageIcon } from "lucide-react";

interface PrivateMediaButtonProps {
  mediaId: string;
  label?: string;
}

export function PrivateMediaButton({
  mediaId,
  label = "View Private Image",
}: PrivateMediaButtonProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleOpen() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/media/signed-url?mediaId=${mediaId}`);
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error || "Unable to load image");
      } else {
        setUrl(data.url);
      }
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="inline-flex flex-col gap-1.5">
      {!url ? (
        <button
          type="button"
          onClick={handleOpen}
          disabled={loading}
          className="inline-flex items-center gap-1.5 border border-ink-bone/20 bg-ink-black px-2.5 py-1 font-mono text-[11px] text-ink-bone hover:border-ink-yellow hover:text-ink-yellow"
        >
          <ImageIcon className="h-3.5 w-3.5" />
          {loading ? "Signing URL..." : label}
        </button>
      ) : (
        <div className="space-y-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={label}
            className="h-24 w-24 border border-ink-bone/20 object-cover"
          />
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-mono text-[10px] text-ink-yellow underline"
          >
            Open full <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}
      {error && <span className="font-mono text-[10px] text-red-300">{error}</span>}
    </div>
  );
}
