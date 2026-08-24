import type { RequestHandler } from "express";
import { prisma } from "../config/database.js";
import { AppError } from "../utils/app-error.js";
import { verifyAccessToken } from "../utils/tokens.js";

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    throw new AppError(401, "Authentication required", "UNAUTHORIZED");
  }

  try {
    const payload = verifyAccessToken(header.slice(7));
    if (payload.type !== "access") throw new Error("Invalid token type");

    const membership = await prisma.orgMember.findUnique({
      where: { orgId_userId: { orgId: payload.orgId, userId: payload.sub } },
      select: { role: true }
    });

    if (!membership) {
      throw new AppError(401, "Organization membership is no longer valid", "UNAUTHORIZED");
    }

    req.auth = { userId: payload.sub, orgId: payload.orgId, role: membership.role };
    next();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(401, "Invalid or expired access token", "UNAUTHORIZED");
  }
};
