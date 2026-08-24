import type { OrgRole } from "../generated/prisma/enums.js";

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        orgId: string;
        role: OrgRole;
      };
    }
  }
}

export {};
