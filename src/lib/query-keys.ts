/** Query-key factory — the single source of truth for cache keys (SPEC §7). */
export const keys = {
  feed: (courseId: string) => ["feed", courseId] as const,
  saved: () => ["saved"] as const,
};
