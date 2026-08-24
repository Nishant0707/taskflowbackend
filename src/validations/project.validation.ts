import { z } from "zod";

export const createProjectSchema = z.object({
  name: z.string().min(2).max(150),
  description: z.string().max(5000).optional()
});

export const updateProjectSchema = createProjectSchema.partial().refine(v => Object.keys(v).length > 0, {
  message: "At least one field is required"
});

export const projectListQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional()
});
