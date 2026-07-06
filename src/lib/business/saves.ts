/**
 * Pure save/un-save planners (SPEC §4). No DB, no I/O: given the current row
 * state, return the intent the API layer should execute. Idempotency and
 * reactivation live here so they are unit-testable and explainable
 * independent of SQL; the UNIQUE(user_id, post_id) constraint plus
 * ON CONFLICT DO UPDATE in the write path guarantees the same under
 * concurrency (belt and suspenders).
 */

export type SaveRow = { active: boolean };

export type SaveIntent =
  | { kind: "insert" } // no row exists → create active row
  | { kind: "reactivate" } // inactive row exists → flip to active
  | { kind: "noop" }; // already active → idempotent no-op

export type UnsaveIntent =
  | { kind: "deactivate" } // active row exists → flip to inactive
  | { kind: "noop" }; // no row, or already inactive → no-op

export function planSave(existing: SaveRow | null): SaveIntent {
  if (existing === null) return { kind: "insert" };
  if (!existing.active) return { kind: "reactivate" };
  return { kind: "noop" };
}

export function planUnsave(existing: SaveRow | null): UnsaveIntent {
  if (existing !== null && existing.active) return { kind: "deactivate" };
  return { kind: "noop" };
}
