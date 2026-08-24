import type { Request, Response } from "express";
import { assignmentService } from "../services/assignment.service.js";

export const assignmentController = {
  assign: async (req: Request, res: Response) => {
    const result = await assignmentService.assign(req.auth!.orgId, req.params.taskId, req.body.userId);
    res.status(result.created ? 201 : 200).json(result);
  },
  unassign: async (req: Request, res: Response) => {
    await assignmentService.unassign(req.auth!.orgId, req.params.taskId, req.params.userId);
    res.status(204).send();
  }
};
