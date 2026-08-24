import { Router } from "express";
import { authController } from "../controllers/auth.controller.js";
import { authRateLimit } from "../middleware/rate-limit.middleware.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import { loginSchema, logoutSchema, refreshSchema, registerSchema } from "../validations/auth.validation.js";

export const authRouter = Router();
authRouter.post("/register", authRateLimit, validateBody(registerSchema), authController.register);
authRouter.post("/login", authRateLimit, validateBody(loginSchema), authController.login);
authRouter.post("/refresh", authRateLimit, validateBody(refreshSchema), authController.refresh);
authRouter.post("/logout", authRateLimit, validateBody(logoutSchema), authController.logout);
authRouter.post("/logout-all", requireAuth, authController.logoutAll);
