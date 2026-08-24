import { Worker } from "bullmq";
import { createWorkerRedis } from "../config/redis.js";
import { prisma } from "../config/database.js";
import { EMAIL_QUEUE, emailDlq, type EmailJobData } from "../queues/email.queue.js";

async function mockSendEmail(data: EmailJobData) {
  console.log(`[mock-email] to=${data.recipientEmail} subject="Task assigned: ${data.taskTitle}"`);
  // Useful for demonstrating retries/DLQ without a real email provider.
  if (data.recipientEmail.startsWith("fail+")) throw new Error("Intentional mock email failure");
}

export const emailWorker = new Worker<EmailJobData>(
  EMAIL_QUEUE,
  async job => {
    await mockSendEmail(job.data);
    return { sent: true, sentAt: new Date().toISOString() };
  },
  {
    connection: createWorkerRedis(),
    concurrency: 5,
    // Bonus: global worker limiter for this queue.
    limiter: { max: 50, duration: 60_000 }
  }
);

emailWorker.on("completed", job => {
  void prisma.notificationOutbox.update({
    where: { id: job.data.outboxId },
    data: { status: "completed", completedAt: new Date(), lastError: null }
  }).catch(console.error);
});

emailWorker.on("failed", (job, error) => {
  if (!job) return;
  void (async () => {
    const maxAttempts = Number(job.opts.attempts ?? 1);
    if (job.attemptsMade >= maxAttempts) {
      await emailDlq.add("failed-task-assigned-email", {
        originalJobId: job.id,
        data: job.data,
        attemptsMade: job.attemptsMade,
        failedReason: error.message,
        failedAt: new Date().toISOString()
      }, { jobId: `dlq-${job.id}` });
      await prisma.notificationOutbox.update({
        where: { id: job.data.outboxId },
        data: { status: "failed", lastError: error.message }
      });
      await job.remove().catch(() => undefined);
    } else {
      await prisma.notificationOutbox.update({
        where: { id: job.data.outboxId },
        data: { lastError: error.message }
      });
    }
  })().catch(console.error);
});
