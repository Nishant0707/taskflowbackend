import { emailQueue } from "../queues/email.queue.js";
import { prisma } from "../config/database.js";
import { AppError } from "../utils/app-error.js";

function mapState(state: string) {
  if (["waiting", "delayed", "waiting-children", "prioritized", "unknown"].includes(state)) return "pending";
  if (state === "active") return "active";
  if (state === "completed") return "completed";
  return "failed";
}

export const jobService = {
  async get(jobId: string, orgId: string) {
    const outbox = await prisma.notificationOutbox.findFirst({ where: { orgId, OR: [{ id: jobId }, { bullJobId: jobId }] } });
    if (!outbox) throw new AppError(404, "Job not found", "JOB_NOT_FOUND");

    const job = await emailQueue.getJob(outbox.bullJobId ?? outbox.id);
    let status = outbox.status === "completed" ? "completed" : outbox.status === "failed" ? "failed" : "pending";
    if (job) status = mapState(await job.getState());

    return {
      id: outbox.bullJobId ?? outbox.id,
      status,
      metadata: {
        type: "TASK_ASSIGNED_EMAIL",
        taskId: outbox.taskId,
        recipientUserId: outbox.userId,
        assignmentId: outbox.assignmentId,
        attemptsMade: job?.attemptsMade ?? 0,
        lastError: outbox.lastError
      }
    };
  }
};
