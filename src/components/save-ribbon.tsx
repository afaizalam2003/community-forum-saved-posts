"use client";

/**
 * The signature interaction: a satin bookmark ribbon draped over the card's
 * top edge. Presentation-only — state and labels come in as props.
 * Keyboard-operable (real <button>), announced via aria-pressed; the tuck
 * animation lives in CSS and is disabled under prefers-reduced-motion.
 */
export function SaveRibbon({
  saved,
  labelSave,
  labelSaved,
  onToggle,
}: {
  saved: boolean;
  labelSave: string;
  labelSaved: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="ribbon"
      aria-pressed={saved}
      aria-label={saved ? labelSaved : labelSave}
      title={saved ? labelSaved : labelSave}
      onClick={onToggle}
    >
      <svg viewBox="0 0 26 46" aria-hidden="true" focusable="false">
        {/* the pennant, swallow-tail at the bottom */}
        <path
          className="ribbon__shape"
          d="M2 1 h22 v43 l-11 -9 -11 9 z"
          strokeLinejoin="round"
        />
        {/* fold shadow under the card edge, visible only when saved */}
        <path className="ribbon__fold" d="M2 1 h22 v3 h-22 z" />
      </svg>
    </button>
  );
}
