import type { Request, Response } from "express";
import { taskService } from "../services/task.service.js";

export const taskController = {
  create: async (req: Request, res: Response) => res.status(201).json(await taskService.create(req.auth!.orgId, req.params.projectId, req.body)),
  list: async (req: Request, res: Response) => res.json(await taskService.list(req.auth!.orgId, req.params.projectId, req.query as any)),
  get: async (req: Request, res: Response) => res.json(await taskService.get(req.auth!.orgId, req.params.taskId)),
  update: async (req: Request, res: Response) => res.json(await taskService.update(req.auth!.orgId, req.params.taskId, req.body)),
  remove: async (req: Request, res: Response) => { await taskService.remove(req.auth!.orgId, req.params.taskId); res.status(204).send(); },
  search: async (req: Request, res: Response) => res.json(await taskService.search(req.auth!.orgId, String(req.query.q), req.query.page, req.query.limit)),
  bulkStatus: async (req: Request, res: Response) => res.json(await taskService.bulkStatus(req.auth!.orgId, req.body.taskIds, req.body.status))
};
