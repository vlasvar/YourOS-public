import "server-only";

import { Redis } from "@upstash/redis";

import { getIntegrationEnv } from "@/lib/env";
import { decryptSecret, encryptSecret } from "@/lib/integrations/crypto";

const refreshTokenKey = "youros:google:refresh-token";

export interface RedisTokenClient {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: string): Promise<unknown>;
}

export class GoogleTokenStore {
  constructor(
    private readonly redis: RedisTokenClient,
    private readonly encryptionKey: string,
  ) {}

  async saveRefreshToken(refreshToken: string): Promise<void> {
    await this.redis.set(refreshTokenKey, encryptSecret(refreshToken, this.encryptionKey));
  }

  async getRefreshToken(): Promise<string | null> {
    const encrypted = await this.redis.get<string>(refreshTokenKey);
    return encrypted ? decryptSecret(encrypted, this.encryptionKey) : null;
  }

  async getStatus(): Promise<"connected" | "not-connected"> {
    return (await this.getRefreshToken()) ? "connected" : "not-connected";
  }
}

export function createGoogleTokenStore(): GoogleTokenStore | null {
  const env = getIntegrationEnv();
  if (!env) return null;
  return new GoogleTokenStore(
    new Redis({ url: env.redisUrl, token: env.redisToken }),
    env.encryptionKey,
  );
}

export function tryCreateGoogleTokenStore(
  create: () => GoogleTokenStore | null = createGoogleTokenStore,
): GoogleTokenStore | null {
  try {
    return create();
  } catch {
    return null;
  }
}
