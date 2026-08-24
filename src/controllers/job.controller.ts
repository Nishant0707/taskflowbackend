import type { Request, Response } from "express";
import { jobService } from "../services/job.service.js";

export const jobController = {
  get: async (req: Request, res: Response) => res.json(await jobService.get(req.params.id, req.auth!.orgId))
};
