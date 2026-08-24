import { Queue } from "bullmq";
import { createQueueRedis } from "../config/redis.js";
import { prisma } from "../config/database.js";

export type EmailJobData = {
  outboxId: string;
  orgId: string;
  taskId: string;
  assignmentId: string;
  recipientUserId: string;
  recipientEmail: string;
  taskTitle: string;
};

const connection = createQueueRedis();
export const EMAIL_QUEUE = "email-notifications";
export const EMAIL_DLQ = "email-notifications-dlq";

export const emailQueue = new Queue<EmailJobData>(EMAIL_QUEUE, {
  connection,
  defaultJobOptions: {
    // BullMQ's attempts includes the first execution. 4 total attempts = 3 retries.
    attempts: 4,
    backoff: { type: "exponential", delay: 1000 },
    removeOnComplete: { age: 86_400, count: 1000 },
    removeOnFail: false
  }
});

export const emailDlq = new Queue(EMAIL_DLQ, { connection });

export async function enqueueOutbox(outbox: {
  id: string;
  orgId: string;
  taskId: string;
  assignmentId: string;
  userId: string;
  recipientEmail: string;
  payload: unknown;
}) {
  const payload = outbox.payload as { taskTitle?: string };
  const job = await emailQueue.add(
    "task-assigned-email",
    {
      outboxId: outbox.id,
      orgId: outbox.orgId,
      taskId: outbox.taskId,
      assignmentId: outbox.assignmentId,
      recipientUserId: outbox.userId,
      recipientEmail: outbox.recipientEmail,
      taskTitle: payload.taskTitle ?? "Task"
    },
    { jobId: outbox.id }
  );

  await prisma.notificationOutbox.update({
    where: { id: outbox.id },
    data: { status: "enqueued", bullJobId: String(job.id), lastError: null }
  });
  return job;
}
