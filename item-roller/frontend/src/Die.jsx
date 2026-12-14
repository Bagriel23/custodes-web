import React from "react";

export default function Die({ className = "", decorative = true }) {
  return (
    <svg
      className={className}
      viewBox="0 0 120 132"
      fill="none"
      aria-hidden={decorative}
    >
      <path d="M60 4 112 34v62l-52 32L8 96V34L60 4Z" />
      <path d="m60 4 30 48 22-18M60 4 30 52 8 34m22 18h60l-30 48-30-48Zm0 0L8 96l52 4 52-4-22-44M60 100v28" />
      <text x="60" y="78" textAnchor="middle" fill="currentColor" stroke="none">
        20
      </text>
    </svg>
  );
}
