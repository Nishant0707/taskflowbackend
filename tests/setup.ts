import "dotenv/config";
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET ||= "test-secret-that-is-definitely-longer-than-32-characters";
process.env.REDIS_URL ||= "redis://localhost:6379";
