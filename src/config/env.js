import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ path: ".env", silent: true });

if (process.env.DOTENV_QUIET === "true") {
}

const envSchema = z.object({
  NODE_ENV: z.string().default("development"),
  PORT: z.coerce.number().int().positive().default(3010),
  FIGMA_TOKEN: z.string().min(1, "FIGMA_TOKEN is required"),
  FIGMA_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),
  FIGMA_CACHE_TTL_MS: z.coerce.number().int().positive().default(300000),
  FIGMA_BATCH_SIZE: z.coerce.number().int().min(1).max(50).default(20),
  FIGMA_RETRY_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(4),
  FIGMA_RETRY_BASE_DELAY_MS: z.coerce.number().int().positive().default(500),
  FIGMA_CHUNK_PAUSE_MS: z.coerce.number().int().nonnegative().default(100),
  FIGMA_MOBILE_WIDTH_THRESHOLD: z.coerce.number().int().positive().default(768),
  LOG_LEVEL: z
    .enum(["trace", "debug", "info", "warn", "error"])
    .default("error"),
});

const parsed = envSchema.parse(process.env);

export const env = parsed;
