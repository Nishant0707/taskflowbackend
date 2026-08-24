import crypto from "node:crypto";
import jwt, { type SignOptions } from "jsonwebtoken";
import type { OrgRole } from "../generated/prisma/enums.js";
import { env } from "../config/env.js";

export type AccessTokenPayload = {
  sub: string;
  orgId: string;
  role: OrgRole;
  type: "access";
};

export function signAccessToken(payload: Omit<AccessTokenPayload, "type">) {
  return jwt.sign(
    { ...payload, type: "access" },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.ACCESS_TOKEN_TTL as SignOptions["expiresIn"] }
  );
}

export function verifyAccessToken(token: string) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
}

export function newRefreshToken() {
  return crypto.randomBytes(48).toString("hex");
}

export function hashRefreshToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function refreshExpiry() {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + env.REFRESH_TOKEN_DAYS);
  return expiresAt;
}
