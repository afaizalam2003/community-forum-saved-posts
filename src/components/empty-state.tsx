"use client";

import Link from "next/link";

export function EmptyState({
  title,
  body,
  ctaLabel,
  ctaHref,
}: {
  title: string;
  body: string;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  return (
    <div className="state">
      <div className="state__glyph" aria-hidden="true">
        <svg width="46" height="44" viewBox="0 0 46 44">
          {/* three catalog ribbons, the middle one tucked */}
          <path
            d="M4 6 h10 v32 l-5 -4.5 -5 4.5 z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
            opacity="0.35"
          />
          <path
            d="M18 2 h10 v36 l-5 -4.5 -5 4.5 z"
            fill="currentColor"
            stroke="none"
          />
          <path
            d="M32 6 h10 v32 l-5 -4.5 -5 4.5 z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
            opacity="0.35"
          />
        </svg>
      </div>
      <p className="state__title">{title}</p>
      <p className="state__body">{body}</p>
      {ctaLabel && ctaHref && (
        <Link className="state__action" href={ctaHref}>
          {ctaLabel}
        </Link>
      )}
    </div>
  );
}
