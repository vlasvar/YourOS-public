import { describe, expect, it } from "vitest";

import {
  googleAuthorizationParams,
  isAllowedEmail,
  persistAllowedGoogleRefreshToken,
  tryPersistAllowedGoogleRefreshToken,
} from "@/auth";

describe("allowed Google account", () => {
  it("compares trimmed email addresses case-insensitively", () => {
    expect(isAllowedEmail(" Alex@Example.com ", "alex@example.COM")).toBe(true);
  });

  it("denies a different or missing email address", () => {
    expect(isAllowedEmail("other@example.com", "alex@example.com")).toBe(false);
    expect(isAllowedEmail(null, "alex@example.com")).toBe(false);
  });

  it("requests offline Gmail read-only and Calendar event access", () => {
    expect(googleAuthorizationParams).toMatchObject({
      access_type: "offline",
      include_granted_scopes: "true",
      prompt: "consent",
    });
    expect(googleAuthorizationParams.scope).toContain(
      "https://www.googleapis.com/auth/gmail.readonly",
    );
    expect(googleAuthorizationParams.scope).toContain(
      "https://www.googleapis.com/auth/calendar.events",
    );
  });

  it("persists a refresh token only for the allowlisted Google account", async () => {
    const saved: string[] = [];
    const save = async (refreshToken: string) => {
      saved.push(refreshToken);
    };

    expect(
      await persistAllowedGoogleRefreshToken(
        {
          provider: "google",
          refreshToken: "allowed-refresh-token",
          email: "alex@example.com",
          allowedEmail: "ALEX@example.com",
        },
        save,
      ),
    ).toBe(true);
    expect(
      await persistAllowedGoogleRefreshToken(
        {
          provider: "google",
          refreshToken: "forbidden-refresh-token",
          email: "other@example.com",
          allowedEmail: "alex@example.com",
        },
        save,
      ),
    ).toBe(false);
    expect(saved).toEqual(["allowed-refresh-token"]);
  });

  it("keeps sign-in usable when integration storage is unavailable", async () => {
    await expect(
      tryPersistAllowedGoogleRefreshToken(
        {
          provider: "google",
          refreshToken: "allowed-refresh-token",
          email: "alex@example.com",
          allowedEmail: "alex@example.com",
        },
        async () => { throw new Error("Redis unavailable"); },
      ),
    ).resolves.toBe(false);
  });
});
