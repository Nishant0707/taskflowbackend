import { describe, expect, it } from "vitest";
import { BCRYPT_ROUNDS, hashPassword, verifyPassword } from "../../src/utils/password.js";
import { hashRefreshToken, newRefreshToken } from "../../src/utils/tokens.js";

describe("authentication helpers", () => {
  it("hashes passwords with bcrypt cost 12", async () => {
    const hash = await hashPassword("Password123!");
    expect(BCRYPT_ROUNDS).toBeGreaterThanOrEqual(12);
    expect(hash).toMatch(/^\$2[aby]\$12\$/);
    expect(await verifyPassword("Password123!", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });

  it("creates opaque refresh tokens and hashes them before storage", () => {
    const token = newRefreshToken();
    expect(token.length).toBeGreaterThan(32);
    expect(hashRefreshToken(token)).not.toBe(token);
    expect(hashRefreshToken(token)).toHaveLength(64);
  });
});
