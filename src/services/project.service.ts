import { projectRepository } from "../repositories/project.repository.js";
import { getPagination } from "../utils/pagination.js";
import { AppError } from "../utils/app-error.js";

export const projectService = {
  create(orgId: string, data: { name: string; description?: string }) {
    return projectRepository.create(orgId, data);
  },

  async list(orgId: string, page?: unknown, limit?: unknown) {
    const p = getPagination(page, limit);
    const result = await projectRepository.list(orgId, p.skip, p.limit);
    return { ...result, page: p.page, limit: p.limit };
  },

  async get(projectId: string, orgId: string) {
    await projectRepository.assertAccess(projectId, orgId);
    const project = await projectRepository.findById(projectId, orgId);
    if (!project) throw new AppError(404, "Project not found", "PROJECT_NOT_FOUND");
    return project;
  },

  async update(projectId: string, orgId: string, data: { name?: string; description?: string }) {
    await projectRepository.assertAccess(projectId, orgId);
    return projectRepository.update(projectId, orgId, data);
  },

  async remove(projectId: string, orgId: string) {
    await projectRepository.assertAccess(projectId, orgId);
    await projectRepository.softDelete(projectId, orgId);
  },

  async dashboard(projectId: string, orgId: string) {
    await projectRepository.assertAccess(projectId, orgId);
    const rows = await projectRepository.dashboard(projectId);
    const counts = { todo: 0, in_progress: 0, review: 0, done: 0 };
    for (const row of rows) counts[row.status] = row._count._all;
    return { projectId, counts };
  }
};
