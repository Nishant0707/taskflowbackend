import "dotenv/config";
import bcrypt from "bcrypt";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.notificationOutbox.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.taskAssignment.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.task.deleteMany();
  await prisma.project.deleteMany();
  await prisma.orgMember.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  const passwordHash = await bcrypt.hash("Password123!", 12);

  const [acme, globex] = await Promise.all([
    prisma.organization.create({ data: { name: "Acme Labs" } }),
    prisma.organization.create({ data: { name: "Globex Corp" } })
  ]);

  const users = await Promise.all([
    prisma.user.create({ data: { name: "Alice Admin", email: "alice@taskflow.local", passwordHash } }),
    prisma.user.create({ data: { name: "Bob Member", email: "bob@taskflow.local", passwordHash } }),
    prisma.user.create({ data: { name: "Carol Member", email: "carol@taskflow.local", passwordHash } }),
    prisma.user.create({ data: { name: "Dave Admin", email: "dave@taskflow.local", passwordHash } }),
    prisma.user.create({ data: { name: "Eve Member", email: "eve@taskflow.local", passwordHash } })
  ]);
  const [alice, bob, carol, dave, eve] = users;

  await prisma.orgMember.createMany({ data: [
    { orgId: acme.id, userId: alice.id, role: "org_admin" },
    { orgId: acme.id, userId: bob.id, role: "member" },
    { orgId: acme.id, userId: carol.id, role: "member" },
    { orgId: globex.id, userId: dave.id, role: "org_admin" },
    { orgId: globex.id, userId: eve.id, role: "member" }
  ]});

  const [website, mobile, billing, internal] = await Promise.all([
    prisma.project.create({ data: { orgId: acme.id, name: "Website Redesign", description: "Refresh public marketing site" } }),
    prisma.project.create({ data: { orgId: acme.id, name: "Mobile App", description: "TaskFlow mobile experience" } }),
    prisma.project.create({ data: { orgId: globex.id, name: "Billing Upgrade", description: "New billing pipeline" } }),
    prisma.project.create({ data: { orgId: globex.id, name: "Internal Tools", description: "Operations tooling" } })
  ]);

  const taskData = [
    [website.id, "Design landing page", "Create hero and pricing layout", "todo", "high"],
    [website.id, "Implement navbar", "Responsive navigation", "in_progress", "medium"],
    [website.id, "SEO audit", "Review metadata and crawlability", "review", "low"],
    [website.id, "Deploy website", "Production deployment", "done", "urgent"],
    [mobile.id, "Authentication screen", "Login and register UI", "in_progress", "high"],
    [mobile.id, "Push notifications", "Mobile notification flow", "todo", "medium"],
    [mobile.id, "Offline cache", "Cache task list", "todo", "low"],
    [billing.id, "Invoice schema", "Model invoice data", "done", "high"],
    [billing.id, "Payment webhook", "Process provider webhooks", "review", "urgent"],
    [billing.id, "Refund endpoint", "Add refund operation", "in_progress", "high"],
    [internal.id, "Admin dashboard", "Operations dashboard", "todo", "medium"],
    [internal.id, "Audit log export", "CSV audit export", "review", "low"]
  ] as const;

  const tasks = [];
  for (let i = 0; i < taskData.length; i++) {
    const [projectId, title, description, status, priority] = taskData[i];
    tasks.push(await prisma.task.create({
      data: {
        projectId, title, description, status, priority,
        dueDate: new Date(Date.now() + (i + 1) * 86_400_000)
      }
    }));
  }

  await prisma.taskAssignment.createMany({ data: [
    { taskId: tasks[0].id, userId: bob.id },
    { taskId: tasks[1].id, userId: carol.id },
    { taskId: tasks[4].id, userId: alice.id },
    { taskId: tasks[5].id, userId: bob.id },
    { taskId: tasks[7].id, userId: eve.id },
    { taskId: tasks[8].id, userId: dave.id },
    { taskId: tasks[10].id, userId: eve.id }
  ]});

  await prisma.comment.createMany({ data: [
    { taskId: tasks[0].id, authorId: alice.id, content: "Please share the first draft by Friday." },
    { taskId: tasks[1].id, authorId: carol.id, content: "Desktop version is ready; mobile is next." },
    { taskId: tasks[8].id, authorId: dave.id, content: "Add idempotency handling before merge." },
    { taskId: tasks[10].id, authorId: eve.id, content: "Initial dashboard metrics are wired." }
  ]});

  console.log("Seed complete");
  console.log("Demo password for all seed users: Password123!");
  console.log("Acme admin: alice@taskflow.local");
  console.log("Globex admin: dave@taskflow.local");
}

main().catch(error => { console.error(error); process.exit(1); }).finally(() => prisma.$disconnect());
