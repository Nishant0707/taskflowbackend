# TaskFlow Architecture

## Components

```text
Client / Postman / Swagger
          |
          v
+-------------------------+
| Express API             |
| Routes -> Controllers   |
| -> Services -> Repos    |
+-------------------------+
     |              |
     |              +------------------+
     v                                 v
+------------+                   +------------+
| PostgreSQL |                   | Redis      |
| Prisma     |                   | BullMQ     |
+------------+                   +------------+
     ^                                 |
     |                                 v
     |                           +------------+
     +---------------------------| Worker     |
                                 | Mock email |
                                 +------------+
```

## Request flow

1. Express receives the HTTP request.
2. JWT middleware validates the access token.
3. Middleware re-validates current `org_members` membership and attaches `userId`, `orgId` and current role.
4. Controller accepts validated input only.
5. Service applies business rules and passes the authenticated `orgId`; client-provided tenant context is never trusted.
6. Repository performs PostgreSQL access through Prisma.
7. API returns consistent success/error JSON.

## Multi-tenancy

Organizations are the tenant boundary. Projects directly contain `org_id`; tasks inherit tenancy through their project. Resource guards compare the resource tenant with authenticated organization context. Cross-tenant access returns 403 and no resource fields.

## Authentication

Passwords use bcrypt cost factor 12. Access tokens are JWTs with 15-minute TTL. Refresh tokens are 7-day random opaque secrets; only SHA-256 hashes are stored. Refresh rotates and revokes the previous refresh token. Membership is rechecked on protected requests so a removed member cannot continue using the role embedded in an older access token.

## Assignment notification consistency

The API cannot atomically commit PostgreSQL and Redis in one ordinary transaction. TaskFlow therefore uses a transactional outbox:

```text
PostgreSQL transaction
  task_assignment
  notification_outbox(pending)
          |
          commit
          |
          v
BullMQ enqueue(jobId = outbox.id)
          |
          v
notification_outbox(enqueued)
```

If Redis is unavailable, the outbox remains durable and a worker-side dispatcher retries it. The API does not return a false successful enqueue response.

## Worker failure behavior

Email processing is asynchronous. Jobs have an initial attempt plus three retries using exponential backoff (approximately 1s, 2s, 4s). Exhausted jobs are moved to a dedicated DLQ and durable status is marked `failed`.

## Database deletion policy

Projects and tasks use soft delete (`deleted_at`) for normal API deletion. RESTRICT is used on project/task parent relations to prevent accidental destructive hard deletes. CASCADE is used for truly dependent rows such as task assignments and comments.

## Deployment

Docker Compose defines four required services: API, Worker, PostgreSQL and Redis. API and Worker use the same application image but different start commands. Prisma migration deployment runs before the API starts.
