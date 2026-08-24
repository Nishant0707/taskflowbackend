import { prisma } from "../config/database.js";
import { AppError } from "../utils/app-error.js";
import { hashRefreshToken, newRefreshToken, refreshExpiry, signAccessToken } from "../utils/tokens.js";
import { hashPassword, verifyPassword } from "../utils/password.js";

async function createSession(userId: string, orgId: string, role: "org_admin" | "member") {
  const refreshToken = newRefreshToken();
  await prisma.refreshToken.create({
    data: { userId, orgId, tokenHash: hashRefreshToken(refreshToken), expiresAt: refreshExpiry() }
  });
  return { accessToken: signAccessToken({ sub: userId, orgId, role }), refreshToken };
}

export const authService = {
  async register(input: { name: string; email: string; password: string; organizationName: string }) {
    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) throw new AppError(409, "Email is already registered", "EMAIL_ALREADY_EXISTS");

    const passwordHash = await hashPassword(input.password);
    const result = await prisma.$transaction(async tx => {
      const user = await tx.user.create({ data: { name: input.name, email: input.email, passwordHash } });
      const org = await tx.organization.create({ data: { name: input.organizationName } });
      await tx.orgMember.create({ data: { userId: user.id, orgId: org.id, role: "org_admin" } });
      return { user, org };
    });

    const tokens = await createSession(result.user.id, result.org.id, "org_admin");
    return {
      user: { id: result.user.id, name: result.user.name, email: result.user.email },
      organization: { id: result.org.id, name: result.org.name, role: "org_admin" },
      ...tokens
    };
  },

  async login(input: { email: string; password: string; organizationId?: string }) {
    const user = await prisma.user.findUnique({
      where: { email: input.email },
      include: { memberships: { include: { org: true } } }
    });
    if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
      throw new AppError(401, "Invalid email or password", "INVALID_CREDENTIALS");
    }

    let membership = input.organizationId
      ? user.memberships.find(m => m.orgId === input.organizationId)
      : user.memberships.length === 1 ? user.memberships[0] : undefined;

    if (!membership && user.memberships.length > 1 && !input.organizationId) {
      throw new AppError(400, "Select an organization", "ORGANIZATION_REQUIRED", {
        organizations: user.memberships.map(m => ({ id: m.orgId, name: m.org.name }))
      });
    }
    if (!membership) throw new AppError(403, "Forbidden", "FORBIDDEN");

    const tokens = await createSession(user.id, membership.orgId, membership.role);
    return {
      user: { id: user.id, name: user.name, email: user.email },
      organization: { id: membership.orgId, name: membership.org.name, role: membership.role },
      ...tokens
    };
  },

  async refresh(refreshToken: string) {
    const tokenHash = hashRefreshToken(refreshToken);
    const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!stored || stored.revokedAt || stored.expiresAt <= new Date()) {
      throw new AppError(401, "Invalid or expired refresh token", "INVALID_REFRESH_TOKEN");
    }

    const membership = await prisma.orgMember.findUnique({
      where: { orgId_userId: { orgId: stored.orgId, userId: stored.userId } }
    });
    if (!membership) throw new AppError(401, "Organization membership is no longer valid", "INVALID_REFRESH_TOKEN");

    const nextPlain = newRefreshToken();
    const nextHash = hashRefreshToken(nextPlain);
    await prisma.$transaction(async tx => {
      const next = await tx.refreshToken.create({
        data: { userId: stored.userId, orgId: stored.orgId, tokenHash: nextHash, expiresAt: refreshExpiry() }
      });
      await tx.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date(), replacedById: next.id }
      });
    });

    return {
      accessToken: signAccessToken({ sub: stored.userId, orgId: stored.orgId, role: membership.role }),
      refreshToken: nextPlain
    };
  },

  async logout(refreshToken: string) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashRefreshToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() }
    });
  },

  async logoutAll(userId: string) {
    await prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }
};
