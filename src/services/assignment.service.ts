import { prisma } from "../config/database.js";
import { taskRepository } from "../repositories/task.repository.js";
import { AppError } from "../utils/app-error.js";
import { enqueueOutbox } from "../queues/email.queue.js";
import { assertValidAssigneeMembership } from "../utils/assignment.js";

export const assignmentService = {
  async assign(orgId: string, taskId: string, userId: string) {
    await taskRepository.assertAccess(taskId, orgId);

    const member = await prisma.orgMember.findUnique({ where: { orgId_userId: { orgId, userId } }, include: { user: true } });
    assertValidAssigneeMembership(Boolean(member));

    const task = await prisma.task.findFirst({ where: { id: taskId, project: { orgId } }, select: { title: true } });
    if (!task) throw new AppError(404, "Task not found", "TASK_NOT_FOUND");

    // Transactional outbox: assignment + durable notification intent commit atomically.
    const result = await prisma.$transaction(async tx => {
      const existing = await tx.taskAssignment.findUnique({
        where: { taskId_userId: { taskId, userId } },
        include: { notification: true }
      });
      if (existing?.notification) return { assignment: existing, outbox: existing.notification, created: false };

      const assignment = existing ?? await tx.taskAssignment.create({ data: { taskId, userId } });
      const outbox = await tx.notificationOutbox.create({
        data: {
          assignmentId: assignment.id,
          orgId,
          taskId,
          userId,
          recipientEmail: member!.user.email,
          payload: { type: "TASK_ASSIGNED", taskTitle: task.title }
        }
      });
      return { assignment, outbox, created: true };
    });

    try {
      const job = await enqueueOutbox(result.outbox);
      return { assignmentId: result.assignment.id, jobId: String(job.id), created: result.created };
    } catch (error) {
      // Assignment remains consistent because the durable outbox row remains pending.
      // The worker's dispatcher will retry enqueueing. We do NOT return a false success.
      await prisma.notificationOutbox.update({
        where: { id: result.outbox.id },
        data: { status: "pending", lastError: error instanceof Error ? error.message : "Queue unavailable" }
      });
      throw new AppError(503, "Assignment saved; notification queue is temporarily unavailable", "QUEUE_UNAVAILABLE", {
        assignmentId: result.assignment.id,
        jobId: result.outbox.id
      });
    }
  },

  async unassign(orgId: string, taskId: string, userId: string) {
    await taskRepository.assertAccess(taskId, orgId);
    const assignment = await prisma.taskAssignment.findUnique({ where: { taskId_userId: { taskId, userId } } });
    if (!assignment) throw new AppError(404, "Task assignment not found", "ASSIGNMENT_NOT_FOUND");
    await prisma.taskAssignment.delete({ where: { id: assignment.id } });
  }
};
