import { Router } from "express";
import { jobController } from "../controllers/job.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

export const jobRouter = Router();
jobRouter.use(requireAuth);
jobRouter.get("/:id", jobController.get);
