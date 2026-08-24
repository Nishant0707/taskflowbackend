import { prisma } from "../config/database.js";
import { AppError } from "../utils/app-error.js";

export const memberService = {
  list(orgId: string) {
    return prisma.orgMember.findMany({
      where: { orgId },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "asc" }
    });
  },

  async add(orgId: string, email: string, role: "org_admin" | "member") {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new AppError(404, "User not found", "USER_NOT_FOUND");
    const existing = await prisma.orgMember.findUnique({ where: { orgId_userId: { orgId, userId: user.id } } });
    if (existing) throw new AppError(409, "User is already a member", "MEMBER_ALREADY_EXISTS");
    return prisma.orgMember.create({ data: { orgId, userId: user.id, role } });
  },

  async updateRole(orgId: string, userId: string, role: "org_admin" | "member") {
    const membership = await prisma.orgMember.findUnique({ where: { orgId_userId: { orgId, userId } } });
    if (!membership) throw new AppError(404, "Member not found", "MEMBER_NOT_FOUND");
    return prisma.orgMember.update({ where: { id: membership.id }, data: { role } });
  },

  async remove(orgId: string, userId: string, actingUserId: string) {
    if (userId === actingUserId) throw new AppError(400, "You cannot remove your own membership", "CANNOT_REMOVE_SELF");
    const membership = await prisma.orgMember.findUnique({ where: { orgId_userId: { orgId, userId } } });
    if (!membership) throw new AppError(404, "Member not found", "MEMBER_NOT_FOUND");
    await prisma.orgMember.delete({ where: { id: membership.id } });
  }
};
