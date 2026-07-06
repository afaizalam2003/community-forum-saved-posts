"use client";

export function ErrorState({
  title,
  body,
  retryLabel,
  onRetry,
}: {
  title: string;
  body?: string;
  retryLabel?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="state" role="alert">
      <p className="state__title">{title}</p>
      {body && <p className="state__body">{body}</p>}
      {retryLabel && onRetry && (
        <button type="button" className="state__action" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
    </div>
  );
}
