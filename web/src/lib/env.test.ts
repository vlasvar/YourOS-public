import { describe, expect, it } from "vitest";

import { getIntegrationEnv, getServerEnv, inspectMissingServerEnv } from "@/lib/env";

const completeEnv = {
  AUTH_SECRET: "secret",
  AUTH_GOOGLE_ID: "google-client-id",
  AUTH_GOOGLE_SECRET: "google-client-secret",
  ALLOWED_GOOGLE_EMAIL: "alex@example.com",
  GOOGLE_SERVICE_ACCOUNT_EMAIL: "service@example.iam.gserviceaccount.com",
  GOOGLE_PRIVATE_KEY: "line1\\nline2",
};

describe("server environment", () => {
  it("normalizes a multiline Google private key", () => {
    expect(getServerEnv(completeEnv).googlePrivateKey).toBe("line1\nline2");
  });

  it("normalizes the allowed Google email", () => {
    expect(
      getServerEnv({ ...completeEnv, ALLOWED_GOOGLE_EMAIL: " Alex@Example.COM " })
        .allowedGoogleEmail,
    ).toBe("alex@example.com");
  });

  it("reports missing variable names without values", () => {
    expect(inspectMissingServerEnv({ AUTH_SECRET: "secret" })).toEqual([
      "AUTH_GOOGLE_ID",
      "AUTH_GOOGLE_SECRET",
      "ALLOWED_GOOGLE_EMAIL",
      "GOOGLE_SERVICE_ACCOUNT_EMAIL",
      "GOOGLE_PRIVATE_KEY",
    ]);
  });

  it("rejects incomplete configuration", () => {
    expect(() => getServerEnv({ AUTH_SECRET: "secret" })).toThrow(
      "Command Center server configuration is incomplete",
    );
  });

  it("keeps finance configuration usable when optional integrations are absent", () => {
    expect(getIntegrationEnv(completeEnv)).toBeNull();
    expect(getServerEnv(completeEnv).googleServiceAccountEmail).toBe("service@example.iam.gserviceaccount.com");
  });

  it("accepts only a complete integration configuration with a 32-byte key", () => {
    const integration = getIntegrationEnv({
      ...completeEnv,
      UPSTASH_REDIS_REST_URL: "https://redis.example.com",
      UPSTASH_REDIS_REST_TOKEN: "redis-token",
      INTEGRATION_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64"),
      CRON_SECRET: "a-secure-cron-secret-with-32-characters",
    });

    expect(integration).toEqual({
      redisUrl: "https://redis.example.com",
      redisToken: "redis-token",
      encryptionKey: Buffer.alloc(32, 1).toString("base64"),
      cronSecret: "a-secure-cron-secret-with-32-characters",
    });
    expect(() =>
      getIntegrationEnv({ ...completeEnv, UPSTASH_REDIS_REST_URL: "https://redis.example.com" }),
    ).toThrow("Google integration configuration is incomplete");
  });

  it("accepts the managed KV variable names provisioned by Vercel Marketplace", () => {
    const integration = getIntegrationEnv({
      ...completeEnv,
      KV_REST_API_URL: "https://managed-redis.example.com",
      KV_REST_API_TOKEN: "managed-redis-token",
      INTEGRATION_ENCRYPTION_KEY: Buffer.alloc(32, 2).toString("base64"),
      CRON_SECRET: "another-secure-cron-secret-with-32-characters",
    });

    expect(integration).toEqual({
      redisUrl: "https://managed-redis.example.com",
      redisToken: "managed-redis-token",
      encryptionKey: Buffer.alloc(32, 2).toString("base64"),
      cronSecret: "another-secure-cron-secret-with-32-characters",
    });
  });
});
