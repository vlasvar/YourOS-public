import { describe, expect, it } from "vitest";

import {
  PaymentInProgressError,
  PaymentLock,
  type PaymentLockClient,
} from "@/lib/integrations/payment-lock";

class MemoryLockClient implements PaymentLockClient {
  private readonly values = new Map<string, string>();

  async set(
    key: string,
    value: string,
    options: { nx: true; ex: number },
  ): Promise<"OK" | null> {
    void options;
    if (this.values.has(key)) return null;
    this.values.set(key, value);
    return "OK";
  }

  async eval(
    _script: string,
    keys: string[],
    args: string[],
  ): Promise<number> {
    const [key] = keys;
    const [token] = args;
    if (key && this.values.get(key) === token) {
      this.values.delete(key);
      return 1;
    }
    return 0;
  }
}

describe("PaymentLock", () => {
  it("serializes concurrent payment writes for the same bill", async () => {
    const lock = new PaymentLock(new MemoryLockClient());
    let releaseFirst!: () => void;
    const firstCanFinish = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const first = lock.withBillLock("bill-1", async () => {
      await firstCanFinish;
      return "first";
    });

    await expect(
      lock.withBillLock("bill-1", async () => "second"),
    ).rejects.toBeInstanceOf(PaymentInProgressError);

    releaseFirst();
    await expect(first).resolves.toBe("first");
  });

  it("releases the lock after success so a later retry can proceed", async () => {
    const lock = new PaymentLock(new MemoryLockClient());

    await expect(lock.withBillLock("bill-1", async () => "first")).resolves.toBe("first");
    await expect(lock.withBillLock("bill-1", async () => "retry")).resolves.toBe("retry");
  });

  it("releases the lock when the payment operation fails", async () => {
    const lock = new PaymentLock(new MemoryLockClient());

    await expect(
      lock.withBillLock("bill-1", async () => {
        throw new Error("sheet write failed");
      }),
    ).rejects.toThrow("sheet write failed");
    await expect(lock.withBillLock("bill-1", async () => "retry")).resolves.toBe("retry");
  });
});
