import type { RequestHandler } from "express";
import type { ZodType } from "zod";

export const validateBody =
  (schema: ZodType): RequestHandler =>
  (req, _res, next) => {
    req.body = schema.parse(req.body);
    next();
  };

export const validateQuery =
  (schema: ZodType): RequestHandler =>
  (req, _res, next) => {
    // Express 5 req.query is read-only.
    // Validate it without assigning back to req.query.
    schema.parse(req.query);

    next();
  };