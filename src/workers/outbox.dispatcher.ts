import { prisma } from "../config/database.js";
import { enqueueOutbox } from "../queues/email.queue.js";

let timer: NodeJS.Timeout | undefined;

export function startOutboxDispatcher() {
  const run = async () => {
    const pending = await prisma.notificationOutbox.findMany({
      where: { status: "pending" },
      orderBy: { createdAt: "asc" },
      take: 20
    });
    for (const outbox of pending) {
      try {
        await enqueueOutbox(outbox);
      } catch (error) {
        await prisma.notificationOutbox.update({
          where: { id: outbox.id },
          data: { lastError: error instanceof Error ? error.message : "Queue unavailable" }
        });
      }
    }
  };

  void run().catch(console.error);
  timer = setInterval(() => void run().catch(console.error), 5000);
}

export function stopOutboxDispatcher() {
  if (timer) clearInterval(timer);
}
