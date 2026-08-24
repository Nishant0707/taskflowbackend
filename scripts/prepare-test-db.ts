import "dotenv/config";
import { spawnSync } from "node:child_process";

const url = process.env.TEST_DATABASE_URL;
if (!url) {
  console.error("TEST_DATABASE_URL is missing from .env");
  process.exit(1);
}
const result = spawnSync("npx prisma migrate deploy", {
  shell: true,
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: url }
});
process.exit(result.status ?? 1);
