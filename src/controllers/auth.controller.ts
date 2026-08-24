import type { Request, Response } from "express";
import { authService } from "../services/auth.service.js";

export const authController = {
  register: async (req: Request, res: Response) => res.status(201).json(await authService.register(req.body)),
  login: async (req: Request, res: Response) => res.json(await authService.login(req.body)),
  refresh: async (req: Request, res: Response) => res.json(await authService.refresh(req.body.refreshToken)),
  logout: async (req: Request, res: Response) => { await authService.logout(req.body.refreshToken); res.status(204).send(); },
  logoutAll: async (req: Request, res: Response) => { await authService.logoutAll(req.auth!.userId); res.status(204).send(); }
};
