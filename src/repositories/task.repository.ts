import type { Prisma, TaskPriority, TaskStatus } from "../generated/prisma/client.js";
import { prisma } from "../config/database.js";
import { AppError } from "../utils/app-error.js";

export type TaskFilters = {
  status?: TaskStatus;
  priority?: TaskPriority;
  assignee?: string;
  dueFrom?: Date;
  dueTo?: Date;
};

export const taskRepository = {
  async assertAccess(taskId: string, orgId: string) {
    const row = await prisma.task.findUnique({
      where: { id: taskId },
      select: {
        id: true,
        deletedAt: true,
        project: { select: { orgId: true, deletedAt: true } }
      }
    });
    if (!row || row.deletedAt || row.project.deletedAt) throw new AppError(404, "Task not found", "TASK_NOT_FOUND");
    if (row.project.orgId !== orgId) throw new AppError(403, "Forbidden", "FORBIDDEN");
    return row;
  },

  create(projectId: string, data: { title: string; description?: string; status?: TaskStatus; priority?: TaskPriority; dueDate?: Date }) {
    return prisma.task.create({ data: { ...data, projectId } });
  },

  findById(taskId: string, orgId: string) {
    return prisma.task.findFirst({
      where: { id: taskId, deletedAt: null, project: { orgId, deletedAt: null } },
      include: {
        assignments: { include: { user: { select: { id: true, name: true, email: true } } } },
        comments: { include: { author: { select: { id: true, name: true } } }, orderBy: { createdAt: "asc" } }
      }
    });
  },

  async list(projectId: string, orgId: string, filters: TaskFilters, skip: number, limit: number) {
    const where: Prisma.TaskWhereInput = {
      projectId,
      deletedAt: null,
      project: { orgId, deletedAt: null },
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.priority ? { priority: filters.priority } : {}),
      ...(filters.assignee ? { assignments: { some: { userId: filters.assignee } } } : {}),
      ...(filters.dueFrom || filters.dueTo
        ? { dueDate: { ...(filters.dueFrom ? { gte: filters.dueFrom } : {}), ...(filters.dueTo ? { lte: filters.dueTo } : {}) } }
        : {})
    };

    const [data, total] = await prisma.$transaction([
      prisma.task.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        include: { assignments: { include: { user: { select: { id: true, name: true, email: true } } } } }
      }),
      prisma.task.count({ where })
    ]);
    return { data, total };
  },

  update(taskId: string, data: { title?: string; description?: string; status?: TaskStatus; priority?: TaskPriority; dueDate?: Date }) {
    return prisma.task.update({ where: { id: taskId }, data });
  },

  softDelete(taskId: string) {
    return prisma.task.update({ where: { id: taskId }, data: { deletedAt: new Date() } });
  }
};
