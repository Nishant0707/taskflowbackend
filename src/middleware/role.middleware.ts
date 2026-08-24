import type { RequestHandler } from "express";
import type { OrgRole } from "../generated/prisma/enums.js";
import { AppError } from "../utils/app-error.js";

export const requireRole = (...roles: OrgRole[]): RequestHandler => (req, _res, next) => {
  if (!req.auth || !roles.includes(req.auth.role)) {
    throw new AppError(403, "Forbidden", "FORBIDDEN");
  }
  next();
};
