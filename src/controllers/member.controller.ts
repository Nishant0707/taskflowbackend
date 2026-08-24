import type { Request, Response } from "express";
import { memberService } from "../services/member.service.js";

export const memberController = {
  list: async (req: Request, res: Response) => res.json(await memberService.list(req.auth!.orgId)),
  add: async (req: Request, res: Response) => res.status(201).json(await memberService.add(req.auth!.orgId, req.body.email, req.body.role)),
  updateRole: async (req: Request, res: Response) => res.json(await memberService.updateRole(req.auth!.orgId, req.params.userId, req.body.role)),
  remove: async (req: Request, res: Response) => { await memberService.remove(req.auth!.orgId, req.params.userId, req.auth!.userId); res.status(204).send(); }
};
