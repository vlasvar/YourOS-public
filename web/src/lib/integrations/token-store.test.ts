import { describe, expect, it } from "vitest";

import { GoogleTokenStore, tryCreateGoogleTokenStore, type RedisTokenClient } from "@/lib/integrations/token-store";

class MemoryRedis implements RedisTokenClient {
  values = new Map<string, string>();

  async get<T>(key: string): Promise<T | null> {
    return (this.values.get(key) as T | undefined) ?? null;
  }

  async set(key: string, value: string): Promise<unknown> {
    this.values.set(key, value);
    return "OK";
  }
}

describe("GoogleTokenStore", () => {
  it("stores only encrypted refresh-token material and recovers it", async () => {
    const redis = new MemoryRedis();
    const store = new GoogleTokenStore(redis, Buffer.alloc(32, 3).toString("base64"));

    await store.saveRefreshToken("sensitive-refresh-token");

    const stored = redis.values.get("youros:google:refresh-token");
    expect(stored).not.toContain("sensitive-refresh-token");
    expect(await store.getRefreshToken()).toBe("sensitive-refresh-token");
    expect(await store.getStatus()).toBe("connected");
  });

  it("reports not connected when no refresh token exists", async () => {
    const store = new GoogleTokenStore(
      new MemoryRedis(),
      Buffer.alloc(32, 4).toString("base64"),
    );

    expect(await store.getRefreshToken()).toBeNull();
    expect(await store.getStatus()).toBe("not-connected");
  });

  it("disables integrations without breaking sign-in when configuration is partial", () => {
    expect(tryCreateGoogleTokenStore(() => { throw new Error("partial configuration"); })).toBeNull();
  });
});
