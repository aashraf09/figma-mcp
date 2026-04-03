import app from "./src/app.js";
import { env } from "./src/config/env.js";
import pino from "pino";

const logger = pino({ level: env.LOG_LEVEL || "info" });

const server = app.listen(env.PORT, () => {
  logger.info(`Server running on http://localhost:${env.PORT}`);
});

const shutdown = (signal) => {
  logger.info(`\n ${signal} received. Shutting down gracefully...`);
  server.close(() => process.exit(0));
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

process.on("unhandledRejection", (error) => {
  logger.error(error, "Unhandled Rejection");
  server.close(() => process.exit(1));
});

process.on("uncaughtException", (error) => {
  logger.error(error, "Uncaught Exception");
  server.close(() => process.exit(1));
});
