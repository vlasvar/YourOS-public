import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const algorithm = "aes-256-gcm";

function decodeKey(encodedKey: string): Buffer {
  const key = Buffer.from(encodedKey, "base64");
  if (key.length !== 32) {
    throw new Error("Integration encryption key must decode to exactly 32 bytes");
  }
  return key;
}

function decodeCanonicalBase64Url(value: string): Buffer {
  const decoded = Buffer.from(value, "base64url");
  if (decoded.toString("base64url") !== value) {
    throw new Error("Encrypted integration secret has invalid encoding");
  }
  return decoded;
}

export function encryptSecret(plaintext: string, encodedKey: string): string {
  if (!plaintext) throw new Error("Integration secret must not be empty");
  const iv = randomBytes(12);
  const cipher = createCipheriv(algorithm, decodeKey(encodedKey), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64url"), tag.toString("base64url"), ciphertext.toString("base64url")].join(".");
}

export function decryptSecret(envelope: string, encodedKey: string): string {
  const [version, ivPart, tagPart, ciphertextPart, unexpected] = envelope.split(".");
  if (version !== "v1" || !ivPart || !tagPart || !ciphertextPart || unexpected) {
    throw new Error("Encrypted integration secret has an invalid envelope");
  }
  const decipher = createDecipheriv(
    algorithm,
    decodeKey(encodedKey),
    decodeCanonicalBase64Url(ivPart),
  );
  decipher.setAuthTag(decodeCanonicalBase64Url(tagPart));
  return Buffer.concat([
    decipher.update(decodeCanonicalBase64Url(ciphertextPart)),
    decipher.final(),
  ]).toString("utf8");
}
