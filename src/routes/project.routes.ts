import { Router } from "express";
import { projectController } from "../controllers/project.controller.js";
import { taskController } from "../controllers/task.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";
import { validateBody, validateQuery } from "../middleware/validate.middleware.js";
import { createProjectSchema, projectListQuerySchema, updateProjectSchema } from "../validations/project.validation.js";
import { createTaskSchema, taskListQuerySchema } from "../validations/task.validation.js";

export const projectRouter = Router();
projectRouter.use(requireAuth);
projectRouter.post("/", validateBody(createProjectSchema), projectController.create);
projectRouter.get("/", validateQuery(projectListQuerySchema), projectController.list);
projectRouter.get("/:projectId", projectController.get);
projectRouter.patch("/:projectId", validateBody(updateProjectSchema), projectController.update);
projectRouter.delete("/:projectId", requireRole("org_admin"), projectController.remove);
projectRouter.get("/:projectId/dashboard", projectController.dashboard);
projectRouter.post("/:projectId/tasks", validateBody(createTaskSchema), taskController.create);
projectRouter.get("/:projectId/tasks", validateQuery(taskListQuerySchema), taskController.list);
