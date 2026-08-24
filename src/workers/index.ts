import "../config/env.js";
import { prisma } from "../config/database.js";
import { emailWorker } from "./email.worker.js";
import { startOutboxDispatcher, stopOutboxDispatcher } from "./outbox.dispatcher.js";

console.log("TaskFlow worker started");
startOutboxDispatcher();

async function shutdown() {
  stopOutboxDispatcher();
  await emailWorker.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
