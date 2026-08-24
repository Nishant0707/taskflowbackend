import { prisma } from "../config/database.js";
import { AppError } from "../utils/app-error.js";

export const projectRepository = {
  async assertAccess(projectId: string, orgId: string) {
    const row = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, orgId: true, deletedAt: true }
    });
    if (!row || row.deletedAt) throw new AppError(404, "Project not found", "PROJECT_NOT_FOUND");
    if (row.orgId !== orgId) throw new AppError(403, "Forbidden", "FORBIDDEN");
    return row;
  },

  create(orgId: string, data: { name: string; description?: string }) {
    return prisma.project.create({ data: { ...data, orgId } });
  },

  findById(projectId: string, orgId: string) {
    return prisma.project.findFirst({ where: { id: projectId, orgId, deletedAt: null } });
  },

  async list(orgId: string, skip: number, limit: number) {
    const where = { orgId, deletedAt: null };
    const [data, total] = await prisma.$transaction([
      prisma.project.findMany({ where, skip, take: limit, orderBy: { createdAt: "desc" } }),
      prisma.project.count({ where })
    ]);
    return { data, total };
  },

  update(projectId: string, orgId: string, data: { name?: string; description?: string }) {
    return prisma.project.update({ where: { id: projectId, orgId }, data });
  },

  softDelete(projectId: string, orgId: string) {
    return prisma.project.update({ where: { id: projectId, orgId }, data: { deletedAt: new Date() } });
  },

  dashboard(projectId: string) {
    return prisma.task.groupBy({
      by: ["status"],
      where: { projectId, deletedAt: null },
      _count: { _all: true }
    });
  }
};
