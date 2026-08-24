import { z } from "zod";

const status = z.enum(["todo", "in_progress", "review", "done"]);
const priority = z.enum(["low", "medium", "high", "urgent"]);

export const createTaskSchema = z.object({
  title: z.string().min(2).max(200),
  description: z.string().max(10000).optional(),
  status: status.optional(),
  priority: priority.optional(),
  dueDate: z.coerce.date().optional()
});

export const updateTaskSchema = createTaskSchema.partial().refine(v => Object.keys(v).length > 0, {
  message: "At least one field is required"
});

export const taskListQuerySchema = z.object({
  status: status.optional(),
  priority: priority.optional(),
  assignee: z.string().uuid().optional(),
  dueFrom: z.coerce.date().optional(),
  dueTo: z.coerce.date().optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional()
}).refine(v => !v.dueFrom || !v.dueTo || v.dueFrom <= v.dueTo, {
  message: "dueFrom must be before dueTo"
});

export const assignmentSchema = z.object({ userId: z.string().uuid() });


export const taskSearchQuerySchema = z.object({
  q: z.string().min(2).max(200),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional()
});

export const bulkStatusSchema = z.object({
  taskIds: z.array(z.string().uuid()).min(1).max(100).transform(ids => [...new Set(ids)]),
  status
});
