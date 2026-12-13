import "server-only";

import { randomUUID } from "node:crypto";
import { Redis } from "@upstash/redis";

import { getIntegrationEnv } from "@/lib/env";

const releaseScript = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
end
return 0
`;

export interface PaymentLockClient {
  set(
    key: string,
    value: string,
    options: { nx: true; ex: number },
  ): Promise<unknown>;
  eval(script: string, keys: string[], args: string[]): Promise<unknown>;
}

export class PaymentInProgressError extends Error {
  constructor() {
    super("This bill already has a payment update in progress");
    this.name = "PaymentInProgressError";
  }
}

export class PaymentLock {
  constructor(
    private readonly redis: PaymentLockClient,
    private readonly ttlSeconds = 300,
  ) {}

  async withBillLock<T>(recordId: string, operation: () => Promise<T>): Promise<T> {
    const key = `youros:payment-lock:${encodeURIComponent(recordId)}`;
    const token = randomUUID();
    const acquired = await this.redis.set(key, token, {
      nx: true,
      ex: this.ttlSeconds,
    });
    if (!acquired) throw new PaymentInProgressError();

    try {
      return await operation();
    } finally {
      try {
        await this.redis.eval(releaseScript, [key], [token]);
      } catch {
        // The finite TTL safely releases an orphaned lock. Do not mask the
        // verified Sheet result or the original payment error.
      }
    }
  }
}

export function createPaymentLock(): PaymentLock {
  const env = getIntegrationEnv();
  if (!env) throw new Error("Payment lock configuration is unavailable");
  return new PaymentLock(new Redis({ url: env.redisUrl, token: env.redisToken }));
}

/**
 * A once-per-window guard on the same Redis (`SET key NX EX seconds`).
 * Returns true when the caller may proceed; the key simply expires, it is
 * never released early.
 */
export async function acquireCooldown(redis: Pick<PaymentLockClient, "set">, name: string, seconds: number): Promise<boolean> {
  const key = `youros:cooldown:${encodeURIComponent(name)}`;
  return Boolean(await redis.set(key, String(Date.now()), { nx: true, ex: seconds }));
}

/** The Redis client behind `createPaymentLock`, for `acquireCooldown`. */
export function createCooldownClient(): Pick<PaymentLockClient, "set"> {
  const env = getIntegrationEnv();
  if (!env) throw new Error("Payment lock configuration is unavailable");
  return new Redis({ url: env.redisUrl, token: env.redisToken });
}
