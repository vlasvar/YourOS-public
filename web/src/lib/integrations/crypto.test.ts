import { describe, expect, it } from "vitest";

import { decryptSecret, encryptSecret } from "@/lib/integrations/crypto";

const key = Buffer.alloc(32, 7).toString("base64");
const otherKey = Buffer.alloc(32, 8).toString("base64");

describe("integration secret encryption", () => {
  it("round-trips a refresh token with a versioned authenticated envelope", () => {
    const envelope = encryptSecret("refresh-token-value", key);

    expect(envelope.startsWith("v1.")).toBe(true);
    expect(decryptSecret(envelope, key)).toBe("refresh-token-value");
  });

  it("uses a fresh IV for every encryption", () => {
    expect(encryptSecret("same-value", key)).not.toBe(encryptSecret("same-value", key));
  });

  it("rejects tampered ciphertext and the wrong key", () => {
    const envelope = encryptSecret("refresh-token-value", key);
    const tampered = `${envelope.slice(0, -1)}${envelope.endsWith("A") ? "B" : "A"}`;

    expect(() => decryptSecret(tampered, key)).toThrow();
    expect(() => decryptSecret(envelope, otherKey)).toThrow();
  });
});
