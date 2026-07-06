"use client";

export function SkeletonCard() {
  return (
    <li>
      <div className="skeleton-card" aria-hidden="true">
        <div className="bone" style={{ width: "18%", height: 9 }} />
        <div className="bone" style={{ width: "58%", height: 15 }} />
        <div className="bone" style={{ width: "92%" }} />
        <div className="bone" style={{ width: "34%", height: 9 }} />
      </div>
    </li>
  );
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <ul className="post-list">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </ul>
  );
}
