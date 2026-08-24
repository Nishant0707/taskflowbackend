import { prisma } from "../src/config/database.js";
export async function resetDb() {
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE notification_outbox, comments, task_assignments, refresh_tokens, tasks, projects, org_members, users, organizations RESTART IDENTITY CASCADE`);
}
export const demoUser = { name: "Test Admin", email: "test.admin@example.com", password: "Password123!", organizationName: "Test Org" };
