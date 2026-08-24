-- Manual DOWN path for the initial Prisma migration.
-- Prisma Migrate does not execute down migrations automatically; keep this beside the migration as rollback documentation.
DROP TABLE IF EXISTS notification_outbox;
DROP TABLE IF EXISTS comments;
DROP TABLE IF EXISTS task_assignments;
DROP TABLE IF EXISTS refresh_tokens;
DROP TABLE IF EXISTS tasks;
DROP TABLE IF EXISTS projects;
DROP TABLE IF EXISTS org_members;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS organizations;
DROP TYPE IF EXISTS "OutboxStatus";
DROP TYPE IF EXISTS "TaskPriority";
DROP TYPE IF EXISTS "TaskStatus";
DROP TYPE IF EXISTS "OrgRole";
