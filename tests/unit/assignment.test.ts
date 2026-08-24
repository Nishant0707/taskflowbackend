import { describe, expect, it } from "vitest";
import { assertValidAssigneeMembership } from "../../src/utils/assignment.js";
import { AppError } from "../../src/utils/app-error.js";

describe("task assignment validation", () => {
  it("accepts a member of the task organization", () => expect(() => assertValidAssigneeMembership(true)).not.toThrow());
  it("rejects a user outside the task organization", () => {
    try { assertValidAssigneeMembership(false); throw new Error("expected failure"); }
    catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe("INVALID_ASSIGNEE");
    }
  });
});
