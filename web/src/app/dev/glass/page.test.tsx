import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

import GlassDevPage from "@/app/dev/glass/page";

afterEach(() => vi.unstubAllEnvs());

describe("/dev/glass", () => {
  it("is a 404 in production", async () => {
    vi.stubEnv("COMMAND_CENTER_DEMO", "true");
    vi.stubEnv("NODE_ENV", "production");
    await expect(GlassDevPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("renders in the local demo, honouring ?theme", async () => {
    vi.stubEnv("COMMAND_CENTER_DEMO", "true");
    vi.stubEnv("NODE_ENV", "development");
    const element = await GlassDevPage({ searchParams: Promise.resolve({ theme: "light" }) });
    expect(element.props).toMatchObject({ theme: "light", themePreference: "system" });
  });
});
