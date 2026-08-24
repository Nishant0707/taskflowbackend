import { Router } from "express";
import { memberController } from "../controllers/member.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import { addMemberSchema, updateMemberRoleSchema } from "../validations/member.validation.js";

export const memberRouter = Router();
memberRouter.use(requireAuth, requireRole("org_admin"));
memberRouter.get("/", memberController.list);
memberRouter.post("/", validateBody(addMemberSchema), memberController.add);
memberRouter.patch("/:userId/role", validateBody(updateMemberRoleSchema), memberController.updateRole);
memberRouter.delete("/:userId", memberController.remove);
