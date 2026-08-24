import { z } from "zod";
export const addMemberSchema = z.object({ email: z.string().email().transform(v => v.toLowerCase()), role: z.enum(["org_admin", "member"]).default("member") });
export const updateMemberRoleSchema = z.object({ role: z.enum(["org_admin", "member"]) });
