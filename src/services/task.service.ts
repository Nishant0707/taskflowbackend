import type { TaskPriority, TaskStatus } from "../generated/prisma/enums.js";
import { projectRepository } from "../repositories/project.repository.js";
import { taskRepository } from "../repositories/task.repository.js";
import { getPagination } from "../utils/pagination.js";
import { AppError } from "../utils/app-error.js";
import { prisma } from "../config/database.js";

export const taskService = {
  async create(orgId: string, projectId: string, data: { title: string; description?: string; status?: TaskStatus; priority?: TaskPriority; dueDate?: Date }) {
    await projectRepository.assertAccess(projectId, orgId);
    return taskRepository.create(projectId, data);
  },

  async list(orgId: string, projectId: string, query: { status?: TaskStatus; priority?: TaskPriority; assignee?: string; dueFrom?: Date; dueTo?: Date; page?: unknown; limit?: unknown }) {
    await projectRepository.assertAccess(projectId, orgId);
    const p = getPagination(query.page, query.limit);
    const { data, total } = await taskRepository.list(projectId, orgId, query, p.skip, p.limit);
    return { data, total, page: p.page, limit: p.limit };
  },

  async get(orgId: string, taskId: string) {
    await taskRepository.assertAccess(taskId, orgId);
    const task = await taskRepository.findById(taskId, orgId);
    if (!task) throw new AppError(404, "Task not found", "TASK_NOT_FOUND");
    return task;
  },

  async update(orgId: string, taskId: string, data: { title?: string; description?: string; status?: TaskStatus; priority?: TaskPriority; dueDate?: Date }) {
    await taskRepository.assertAccess(taskId, orgId);
    return taskRepository.update(taskId, data);
  },

  async remove(orgId: string, taskId: string) {
    await taskRepository.assertAccess(taskId, orgId);
    await taskRepository.softDelete(taskId);
  },

  async search(orgId: string, q: string, page?: unknown, limit?: unknown) {
    const p = getPagination(page, limit);
    type SearchRow = { id: string; projectId: string; title: string; description: string | null; status: TaskStatus; priority: TaskPriority; dueDate: Date | null; createdAt: Date; rank: number };
    const data = await prisma.$queryRaw<SearchRow[]>`
      SELECT t.id,
             t.project_id AS "projectId",
             t.title,
             t.description,
             t.status,
             t.priority,
             t.due_date AS "dueDate",
             t.created_at AS "createdAt",
             ts_rank(
               to_tsvector('english', coalesce(t.title, '') || ' ' || coalesce(t.description, '')),
               plainto_tsquery('english', ${q})
             ) AS rank
      FROM tasks t
      JOIN projects p ON p.id = t.project_id
      WHERE p.org_id = ${orgId}::uuid
        AND p.deleted_at IS NULL
        AND t.deleted_at IS NULL
        AND to_tsvector('english', coalesce(t.title, '') || ' ' || coalesce(t.description, ''))
            @@ plainto_tsquery('english', ${q})
      ORDER BY rank DESC, t.created_at DESC
      LIMIT ${p.limit} OFFSET ${p.skip}
    `;
    const totalRows = await prisma.$queryRaw<Array<{ count: bigint }>>`
      SELECT count(*)::bigint AS count
      FROM tasks t
      JOIN projects p ON p.id = t.project_id
      WHERE p.org_id = ${orgId}::uuid
        AND p.deleted_at IS NULL
        AND t.deleted_at IS NULL
        AND to_tsvector('english', coalesce(t.title, '') || ' ' || coalesce(t.description, ''))
            @@ plainto_tsquery('english', ${q})
    `;
    return { data, total: Number(totalRows[0]?.count ?? 0), page: p.page, limit: p.limit };
  },

  async bulkStatus(orgId: string, taskIds: string[], status: TaskStatus) {
    const rows = await prisma.task.findMany({
      where: { id: { in: taskIds } },
      select: { id: true, deletedAt: true, project: { select: { orgId: true, deletedAt: true } } }
    });
    if (rows.some(row => row.project.orgId !== orgId)) throw new AppError(403, "Forbidden", "FORBIDDEN");
    if (rows.length !== taskIds.length || rows.some(row => row.deletedAt || row.project.deletedAt)) {
      throw new AppError(404, "One or more tasks were not found", "TASK_NOT_FOUND");
    }
    const result = await prisma.task.updateMany({
      where: { id: { in: taskIds }, deletedAt: null, project: { orgId, deletedAt: null } },
      data: { status }
    });
    return { updated: result.count, status };
  }
};
