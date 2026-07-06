import { describe, expect, it } from "vitest";
import { planSave, planUnsave } from "@/lib/business/saves";

// Full truth table from SPEC §4:
//
// | existing row       | planSave →   | planUnsave →  |
// |--------------------|--------------|---------------|
// | null               | insert       | noop          |
// | { active: false }  | reactivate   | noop          |
// | { active: true }   | noop         | deactivate    |

describe("planSave", () => {
  it("inserts when the user has never saved the post", () => {
    expect(planSave(null)).toEqual({ kind: "insert" });
  });

  it("reactivates the existing row after a previous un-save", () => {
    expect(planSave({ active: false })).toEqual({ kind: "reactivate" });
  });

  it("is an idempotent no-op when already saved", () => {
    expect(planSave({ active: true })).toEqual({ kind: "noop" });
  });
});

describe("planUnsave", () => {
  it("is a no-op when the user never saved the post", () => {
    expect(planUnsave(null)).toEqual({ kind: "noop" });
  });

  it("is a no-op when the save is already inactive", () => {
    expect(planUnsave({ active: false })).toEqual({ kind: "noop" });
  });

  it("deactivates (soft delete) an active save", () => {
    expect(planUnsave({ active: true })).toEqual({ kind: "deactivate" });
  });
});
