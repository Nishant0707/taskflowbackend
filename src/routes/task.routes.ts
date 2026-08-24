import { Router } from "express";
import { taskController } from "../controllers/task.controller.js";
import { assignmentController } from "../controllers/assignment.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { validateBody, validateQuery } from "../middleware/validate.middleware.js";
import { assignmentSchema, bulkStatusSchema, taskSearchQuerySchema, updateTaskSchema } from "../validations/task.validation.js";

export const taskRouter = Router();
taskRouter.use(requireAuth);
taskRouter.get("/search", validateQuery(taskSearchQuerySchema), taskController.search);
taskRouter.patch("/bulk/status", validateBody(bulkStatusSchema), taskController.bulkStatus);
taskRouter.get("/:taskId", taskController.get);
taskRouter.patch("/:taskId", validateBody(updateTaskSchema), taskController.update);
taskRouter.delete("/:taskId", taskController.remove);
taskRouter.post("/:taskId/assignments", validateBody(assignmentSchema), assignmentController.assign);
taskRouter.delete("/:taskId/assignments/:userId", assignmentController.unassign);
