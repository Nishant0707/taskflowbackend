import { describe, expect, it } from "vitest";
import { getPagination } from "../../src/utils/pagination.js";

describe("getPagination", () => {
  it("uses defaults", () => expect(getPagination()).toEqual({ page: 1, limit: 20, skip: 0 }));
  it("calculates offset", () => expect(getPagination(3, 10)).toEqual({ page: 3, limit: 10, skip: 20 }));
  it("caps limit at 100", () => expect(getPagination(1, 500).limit).toBe(100));
});
