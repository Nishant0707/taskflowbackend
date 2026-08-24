import IORedis from "ioredis";
import { env } from "./env.js";

export function createQueueRedis() {
  return new IORedis(env.REDIS_URL, { maxRetriesPerRequest: 1 });
}

export function createWorkerRedis() {
  return new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });
}
