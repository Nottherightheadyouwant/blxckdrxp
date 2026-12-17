import React from "react";

interface InkBleedDividerProps {
  from: "black" | "yellow";
  to: "black" | "yellow";
}

/**
 * Organic ink-bleed wave transition switching between Ink Black (#0B0A09) and Amber Yellow (#F5B301).
 */
export function InkBleedDivider({ from, to }: InkBleedDividerProps) {
  const bgClass = from === "black" ? "bg-ink-black" : "bg-ink-yellow";
  const fillHex = to === "black" ? "#0B0A09" : "#FEC049";

  return (
    <div
      className={`relative -my-px w-full overflow-hidden leading-none ${bgClass}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        className="ink-bleed-svg block h-14 w-full sm:h-24"
      >
        <path
          d="M0,32 C120,96 210,12 310,48 C390,77 410,115 445,115 C485,115 495,38 590,34 C710,28 745,102 820,102 C885,102 910,22 1030,44 C1140,64 1185,112 1245,112 C1310,112 1350,34 1440,52 L1440,120 L0,120 Z"
          fill={fillHex}
        />
      </svg>
    </div>
  );
}
