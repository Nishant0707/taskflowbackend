import type { Request, Response } from "express";
import { projectService } from "../services/project.service.js";

export const projectController = {
  create: async (req: Request, res: Response) => res.status(201).json(await projectService.create(req.auth!.orgId, req.body)),
  list: async (req: Request, res: Response) => res.json(await projectService.list(req.auth!.orgId, req.query.page, req.query.limit)),
  get: async (req: Request, res: Response) => res.json(await projectService.get(req.params.projectId, req.auth!.orgId)),
  update: async (req: Request, res: Response) => res.json(await projectService.update(req.params.projectId, req.auth!.orgId, req.body)),
  remove: async (req: Request, res: Response) => { await projectService.remove(req.params.projectId, req.auth!.orgId); res.status(204).send(); },
  dashboard: async (req: Request, res: Response) => res.json(await projectService.dashboard(req.params.projectId, req.auth!.orgId))
};
