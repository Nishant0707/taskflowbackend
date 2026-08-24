import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import { resetDb, demoUser } from "../helpers.js";
import { emailQueue } from "../../src/queues/email.queue.js";

describe("TaskFlow integration", () => {
  beforeEach(async () => { await resetDb(); await emailQueue.obliterate({ force: true }).catch(() => undefined); });

  it("supports register + login", async () => {
    await request(app).post("/auth/register").send(demoUser).expect(201);
    const login = await request(app).post("/auth/login").send({ email: demoUser.email, password: demoUser.password }).expect(200);
    expect(login.body.accessToken).toBeTruthy();
    expect(login.body.refreshToken).toBeTruthy();
  });

  it("supports task CRUD with pagination", async () => {
    const reg = await request(app).post("/auth/register").send(demoUser).expect(201);
    const token = reg.body.accessToken;
    const project = await request(app).post("/projects").set("Authorization", `Bearer ${token}`).send({ name: "Project A" }).expect(201);
    const task = await request(app).post(`/projects/${project.body.id}/tasks`).set("Authorization", `Bearer ${token}`).send({ title: "Implement API", priority: "high" }).expect(201);
    await request(app).get(`/tasks/${task.body.id}`).set("Authorization", `Bearer ${token}`).expect(200);
    await request(app).patch(`/tasks/${task.body.id}`).set("Authorization", `Bearer ${token}`).send({ status: "in_progress" }).expect(200);
    const list = await request(app).get(`/projects/${project.body.id}/tasks?page=1&limit=20&status=in_progress`).set("Authorization", `Bearer ${token}`).expect(200);
    expect(list.body.total).toBe(1);
    expect(list.body.page).toBe(1);
    await request(app).delete(`/tasks/${task.body.id}`).set("Authorization", `Bearer ${token}`).expect(204);
  });

  it("returns 403 for cross-tenant project access", async () => {
    const a = await request(app).post("/auth/register").send(demoUser).expect(201);
    const b = await request(app).post("/auth/register").send({ ...demoUser, email: "tenant.b@example.com", organizationName: "Tenant B" }).expect(201);
    const bProject = await request(app).post("/projects").set("Authorization", `Bearer ${b.body.accessToken}`).send({ name: "Secret B" }).expect(201);
    const response = await request(app).get(`/projects/${bProject.body.id}`).set("Authorization", `Bearer ${a.body.accessToken}`).expect(403);
    expect(response.body).toEqual({ error: "Forbidden", code: "FORBIDDEN", details: {} });
    expect(JSON.stringify(response.body)).not.toContain("Secret B");
  });

  it("returns consistent validation errors", async () => {
    const response = await request(app).post("/auth/register").send({ email: "not-an-email" }).expect(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(response.body).toHaveProperty("details");
  });

  it("task assignment creates a BullMQ job", async () => {
    const admin = await request(app).post("/auth/register").send(demoUser).expect(201);
    await request(app).post("/auth/register").send({ ...demoUser, email: "member@example.com", organizationName: "Other Org" }).expect(201);
    const token = admin.body.accessToken;
    const member = await request(app).post("/members").set("Authorization", `Bearer ${token}`).send({ email: "member@example.com", role: "member" }).expect(201);
    const project = await request(app).post("/projects").set("Authorization", `Bearer ${token}`).send({ name: "Queue Project" }).expect(201);
    const task = await request(app).post(`/projects/${project.body.id}/tasks`).set("Authorization", `Bearer ${token}`).send({ title: "Queued assignment" }).expect(201);
    const assigned = await request(app).post(`/tasks/${task.body.id}/assignments`).set("Authorization", `Bearer ${token}`).send({ userId: member.body.userId }).expect(201);
    expect(assigned.body.jobId).toBeTruthy();
    expect(await emailQueue.getJob(assigned.body.jobId)).toBeTruthy();
  });
});
