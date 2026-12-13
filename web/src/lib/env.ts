import "server-only";

import { z } from "zod";

const serverEnvKeys = [
  "AUTH_SECRET",
  "AUTH_GOOGLE_ID",
  "AUTH_GOOGLE_SECRET",
  "ALLOWED_GOOGLE_EMAIL",
  "GOOGLE_SERVICE_ACCOUNT_EMAIL",
  "GOOGLE_PRIVATE_KEY",
] as const;

type ProcessEnvironment = Record<string, string | undefined>;

const serverEnvSchema = z.object({
  AUTH_SECRET: z.string().min(1),
  AUTH_GOOGLE_ID: z.string().min(1),
  AUTH_GOOGLE_SECRET: z.string().min(1),
  ALLOWED_GOOGLE_EMAIL: z.string().trim().email(),
  GOOGLE_SERVICE_ACCOUNT_EMAIL: z.string().trim().email(),
  GOOGLE_PRIVATE_KEY: z.string().min(1),
});

const integrationEnvKeys = [
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "INTEGRATION_ENCRYPTION_KEY",
  "CRON_SECRET",
] as const;

const integrationEnvSchema = z.object({
  UPSTASH_REDIS_REST_URL: z.url(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1),
  INTEGRATION_ENCRYPTION_KEY: z.string().refine(
    (value) => Buffer.from(value, "base64").length === 32,
    "must decode to 32 bytes",
  ),
  CRON_SECRET: z.string().min(32),
});

export type ServerEnv = {
  authSecret: string;
  authGoogleId: string;
  authGoogleSecret: string;
  allowedGoogleEmail: string;
  googleServiceAccountEmail: string;
  googlePrivateKey: string;
};

export type IntegrationEnv = {
  redisUrl: string;
  redisToken: string;
  encryptionKey: string;
  cronSecret: string;
};

export function inspectMissingServerEnv(
  environment: ProcessEnvironment = process.env,
): string[] {
  return serverEnvKeys.filter((key) => !environment[key]?.trim());
}

export function getServerEnv(
  environment: ProcessEnvironment = process.env,
): ServerEnv {
  const result = serverEnvSchema.safeParse(environment);

  if (!result.success) {
    const missing = inspectMissingServerEnv(environment);
    const suffix = missing.length ? ` Missing: ${missing.join(", ")}.` : "";
    throw new Error(`Command Center server configuration is incomplete.${suffix}`);
  }

  return {
    authSecret: result.data.AUTH_SECRET,
    authGoogleId: result.data.AUTH_GOOGLE_ID,
    authGoogleSecret: result.data.AUTH_GOOGLE_SECRET,
    allowedGoogleEmail: result.data.ALLOWED_GOOGLE_EMAIL.toLowerCase(),
    googleServiceAccountEmail: result.data.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    googlePrivateKey: result.data.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n"),
  };
}

export function getIntegrationEnv(
  environment: ProcessEnvironment = process.env,
): IntegrationEnv | null {
  const integrationEnvironment: ProcessEnvironment = {
    ...environment,
    UPSTASH_REDIS_REST_URL:
      environment.UPSTASH_REDIS_REST_URL ?? environment.KV_REST_API_URL,
    UPSTASH_REDIS_REST_TOKEN:
      environment.UPSTASH_REDIS_REST_TOKEN ?? environment.KV_REST_API_TOKEN,
  };
  const configured = integrationEnvKeys.filter((key) => integrationEnvironment[key]?.trim());
  if (configured.length === 0) return null;
  const result = integrationEnvSchema.safeParse(integrationEnvironment);
  if (!result.success) {
    const missing = integrationEnvKeys.filter((key) => !integrationEnvironment[key]?.trim());
    const suffix = missing.length ? ` Missing: ${missing.join(", ")}.` : "";
    throw new Error(`Google integration configuration is incomplete.${suffix}`);
  }
  return {
    redisUrl: result.data.UPSTASH_REDIS_REST_URL,
    redisToken: result.data.UPSTASH_REDIS_REST_TOKEN,
    encryptionKey: result.data.INTEGRATION_ENCRYPTION_KEY,
    cronSecret: result.data.CRON_SECRET,
  };
}
