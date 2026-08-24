# TaskFlow Backend

Production-style multi-tenant project/task backend built with Node.js, TypeScript, Express, PostgreSQL, Prisma, Redis and BullMQ.

## 1. Stack

- Node.js 22+
- TypeScript
- Express 5
- PostgreSQL
- Prisma ORM 7
- Redis
- BullMQ
- Zod
- JWT access tokens + opaque rotating refresh tokens
- bcrypt cost factor 12
- Vitest + Supertest
- Swagger UI
- Docker Compose

## 2. Why PostgreSQL is on port 5433 locally

If PostgreSQL was installed on Windows it commonly already owns host port 5432. Docker therefore publishes its PostgreSQL service as `localhost:5433`. Inside Docker, API and Worker still connect to `postgres:5432`.

You do not need to manually create tables in pgAdmin. Prisma migrations do that.

Optional pgAdmin connection to the Docker DB:

- Host: localhost
- Port: 5433
- Username: taskflow
- Password: taskflow
- Database: taskflow

## 3. First-time setup on Windows PowerShell

```powershell
cd D:\Codes
mkdir TaskFlow
cd TaskFlow
# Copy the project files here, or extract the provided scaffold.

Copy-Item .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the printed random string into `.env` as `JWT_ACCESS_SECRET`.

Install packages:

```powershell
npm install
```

Start only infrastructure first:

```powershell
docker compose up -d postgres redis

docker compose ps
```

Generate Prisma Client:

```powershell
npm run prisma:generate
```

Create the initial migration without applying it yet:

```powershell
npx prisma migrate dev --name init --create-only
```

Append the full-text-search GIN index to the generated migration:

```powershell
$folder = Get-ChildItem prisma\migrations -Directory | Sort-Object Name -Descending | Select-Object -First 1
Get-Content prisma\full-text-index.sql | Add-Content "$($folder.FullName)\migration.sql"
Copy-Item prisma\rollback-init.sql "$($folder.FullName)\rollback.sql"
```

Apply migration:

```powershell
npx prisma migrate dev
```

Seed the DB:

```powershell
npm run db:seed
```

Run API:

```powershell
npm run dev
```

Open another PowerShell terminal and run Worker:

```powershell
cd D:\Codes\TaskFlow
npm run dev:worker
```

Verify:

- Health: http://localhost:4000/health
- Swagger: http://localhost:4000/docs
- OpenAPI JSON: http://localhost:4000/openapi.json

## 4. Seed users

All seed users use password `Password123!`.

- alice@taskflow.local — Acme Labs org_admin
- bob@taskflow.local — Acme Labs member
- carol@taskflow.local — Acme Labs member
- dave@taskflow.local — Globex Corp org_admin
- eve@taskflow.local — Globex Corp member

The seed creates 2 organizations, 5 users, 4 projects, 12 tasks, assignments and comments.

## 5. Authentication flow

### Register

`POST /auth/register`

```json
{
  "name": "Nishant",
  "email": "nishant@example.com",
  "password": "Password123!",
  "organizationName": "TaskFlow Demo"
}
```

Registration creates the user, organization and `org_admin` membership.

### Login

`POST /auth/login`

```json
{
  "email": "alice@taskflow.local",
  "password": "Password123!"
}
```

The response contains a 15-minute JWT access token and 7-day refresh token.

Send the access token as:

```text
Authorization: Bearer <accessToken>
```

### Refresh

`POST /auth/refresh`

```json
{ "refreshToken": "<refresh-token>" }
```

Refresh tokens are random opaque values. Only their SHA-256 hashes are stored in PostgreSQL. Refresh rotates the token and revokes the old token.

### Logout

`POST /auth/logout`

```json
{ "refreshToken": "<refresh-token>" }
```

### Logout all devices

`POST /auth/logout-all` with Bearer access token.

All four required authentication endpoints are rate-limited to 10 requests/minute/IP.

## 6. Multi-tenant security

The client never chooses `org_id` for project/task operations.

The access token contains user and organization context. `requireAuth` verifies the JWT, then re-checks the user's current organization membership in PostgreSQL and attaches:

```ts
req.auth = { userId, orgId, role }
```

Every project/task service receives `req.auth.orgId` and scopes data to it.

For resource IDs belonging to another organization, the tenant guard returns:

```json
{
  "error": "Forbidden",
  "code": "FORBIDDEN",
  "details": {}
}
```

No project/task fields from the other tenant are returned.

## 7. RBAC

Roles:

- `org_admin`
- `member`

Only `org_admin` can:

- delete projects
- add organization members
- remove organization members
- change organization member roles

Routes:

- `GET /members`
- `POST /members`
- `PATCH /members/:userId/role`
- `DELETE /members/:userId`

## 8. Projects API

- `POST /projects`
- `GET /projects?page=1&limit=20`
- `GET /projects/:projectId`
- `PATCH /projects/:projectId`
- `DELETE /projects/:projectId` — org_admin
- `GET /projects/:projectId/dashboard`

Delete is a soft delete using `deleted_at`.

Dashboard response:

```json
{
  "projectId": "uuid",
  "counts": {
    "todo": 3,
    "in_progress": 2,
    "review": 1,
    "done": 4
  }
}
```

## 9. Tasks API

- `POST /projects/:projectId/tasks`
- `GET /projects/:projectId/tasks`
- `GET /tasks/:taskId`
- `PATCH /tasks/:taskId`
- `DELETE /tasks/:taskId`

Filters:

```text
GET /projects/:projectId/tasks?status=in_progress&priority=high&assignee=<uuid>&dueFrom=2026-08-01&dueTo=2026-08-31&page=1&limit=20
```

Offset pagination response:

```json
{
  "data": [],
  "total": 0,
  "page": 1,
  "limit": 20
}
```

Bonus routes:

- `GET /tasks/search?q=payment&page=1&limit=20`
- `PATCH /tasks/bulk/status`

Bulk body:

```json
{
  "taskIds": ["uuid-1", "uuid-2"],
  "status": "done"
}
```

## 10. Assignment API

Assign:

`POST /tasks/:taskId/assignments`

```json
{ "userId": "uuid" }
```

The server checks that the task belongs to the authenticated organization and that the assignee is a member of the same organization.

Success returns a `jobId`.

Unassign:

`DELETE /tasks/:taskId/assignments/:userId`

## 11. Background job consistency strategy

Task assignment uses a transactional outbox:

1. PostgreSQL transaction creates `task_assignments` row.
2. Same transaction creates `notification_outbox` row.
3. Transaction commits.
4. API enqueues BullMQ using the outbox UUID as the BullMQ job ID.
5. API returns success only if enqueue succeeds.
6. If Redis enqueue fails, the durable outbox remains `pending`, the API returns `503 QUEUE_UNAVAILABLE`, and the Worker dispatcher retries pending outbox rows.
7. Retrying the assignment request reuses the existing assignment/outbox instead of creating duplicates.

This avoids the unsafe sequence “DB committed but notification intent vanished because Redis was down.”

## 12. BullMQ retry/DLQ

Email jobs use:

- 4 total BullMQ attempts = initial execution + 3 retries
- exponential backoff seed 1000ms
- retry gaps approximately 1s, 2s, 4s
- worker limiter 50 email jobs/minute

After the final failure, the worker copies the job metadata to `email-notifications-dlq`, marks the outbox `failed`, and removes the failed source queue job.

Mock email sending logs to the Worker terminal. An email beginning with `fail+` intentionally throws so retry/DLQ behavior can be demonstrated.

## 13. Job status

`GET /jobs/:id`

Example:

```json
{
  "id": "job-id",
  "status": "completed",
  "metadata": {
    "type": "TASK_ASSIGNED_EMAIL",
    "taskId": "uuid",
    "recipientUserId": "uuid",
    "assignmentId": "uuid",
    "attemptsMade": 1,
    "lastError": null
  }
}
```

Supported public statuses:

- pending
- active
- completed
- failed

Job lookup is tenant-scoped through the outbox `org_id`.

## 14. Foreign-key decisions

- `organizations -> projects`: RESTRICT. Organization deletion must not silently destroy projects; organizations are not hard-deleted by this API.
- `projects -> tasks`: RESTRICT. Projects/tasks use soft delete; hard deletion should not silently remove task data.
- `tasks -> task_assignments`: CASCADE. Assignment rows have no meaning if a task is physically removed.
- `tasks -> comments`: CASCADE. Comments are task-owned dependent records.
- `users -> task_assignments`: RESTRICT. Prevent hard deleting a user who still owns assignment/audit relationships.
- `users -> comments`: RESTRICT. Preserve comment authorship/audit integrity.
- users/organizations -> refresh tokens: CASCADE because sessions are ephemeral security records.
- task assignment -> notification outbox: CASCADE because an assignment notification belongs to that assignment.

## 15. Index justification

Indexes live in `prisma/schema.prisma` next to comments explaining why they exist.

Important indexes:

- unique `users.email`
- unique `(org_id,user_id)` membership
- `(org_id,role)` member/admin queries
- `(org_id,deleted_at)` project tenant lists
- `(project_id,status,deleted_at)` task status filter
- `(project_id,priority,deleted_at)` task priority filter
- `tasks.due_date` date-range filtering
- unique `(task_id,user_id)` assignment deduplication
- `task_assignments.user_id` assignee filtering
- `(task_id,created_at)` comments
- GIN functional full-text index for task title+description

## 16. Migrations and rollback

Schema changes must go through Prisma migrations. Do not create a manually maintained `schema.sql`.

Development migration:

```powershell
npx prisma migrate dev --name descriptive_name
```

Production/Docker migration:

```powershell
npx prisma migrate deploy
```

Prisma does not automatically run DOWN migrations. For the assessment, each important migration can include a reviewed `rollback.sql` next to `migration.sql`. `rollback-init.sql` is included as the initial DOWN plan.

Never run the rollback on production blindly; review it first because dropping tables is destructive.

## 17. Tests

A dedicated `taskflow_test` database is created by the PostgreSQL Docker init script.

Run unit tests:

```powershell
npm run test:unit
```

Run integration tests:

```powershell
npm run test:integration
```

The integration script applies migrations to `TEST_DATABASE_URL` first. Tests truncate tables between tests for isolation.

Coverage:

```powershell
npm run test:coverage
```

Included automated checks:

- bcrypt password hashing cost >= 12
- password verify logic
- refresh token hashing
- pagination helper
- task assignment membership validation
- register/login flow
- task CRUD/filter/pagination
- cross-tenant project access => 403 without sensitive data
- validation error format
- assignment => BullMQ job exists

## 18. Docker full stack

After migrations exist, stop local dev processes and run:

```powershell
docker compose down

docker compose up --build
```

Then seed inside the API container:

```powershell
docker compose exec api npm run db:seed
```

Check:

```powershell
docker compose ps
docker compose logs -f api
docker compose logs -f worker
```

Reset absolutely everything, including DB volumes:

```powershell
docker compose down -v
```

Use `down -v` only when you intentionally want to erase local data.

## 19. Common Windows problems

### Docker says port already allocated

PostgreSQL Docker is deliberately mapped to host 5433 to avoid the normal local PostgreSQL 5432 conflict.

If 5433 is also occupied, change only the host side:

```yaml
ports:
  - "5434:5432"
```

Then change `.env` URLs from `localhost:5433` to `localhost:5434`.

### Prisma cannot reach DB

Check:

```powershell
docker compose ps
docker compose logs postgres
```

Then confirm `.env` contains `localhost:5433` when running Prisma from Windows.

### API works but jobs stay pending

Run the Worker:

```powershell
npm run dev:worker
```

and confirm Redis:

```powershell
docker compose logs redis
```

### Generated Prisma imports missing

Run:

```powershell
npm run prisma:generate
```

## 20. Submission checklist

Before submission:

1. `npm run build` passes.
2. `npm run test` passes.
3. `npm run test:coverage` generates coverage.
4. `docker compose up --build` starts API, Worker, PostgreSQL and Redis.
5. Swagger UI opens at `/docs`.
6. Postman collection imports and executes in order.
7. `.env` is not committed.
8. `.env.example` is committed.
9. Prisma migration folders are committed.
10. Seed creates exactly the required demonstration dataset or more.
11. Cross-tenant demo returns 403.
12. Assignment returns `jobId` and Worker logs mock email.
13. Failed email demo shows retries and DLQ.
14. README and `ARCHITECTURE.md` are committed.
15. Record a short demo video showing the above.
