import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/active-register/repository", () => ({
  ActiveRegisterRepository: class {
    async readMatrix() {
      return [];
    }
  },
}));

describe("command center demo isolation", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("loads the production repository instead of demo records during a production build/runtime", async () => {
    vi.stubEnv("COMMAND_CENTER_DEMO", "true");
    vi.stubEnv("NODE_ENV", "production");

    const { loadCommandCenterSnapshot } = await import(
      "@/lib/command-center-data"
    );
    const snapshot = await loadCommandCenterSnapshot();

    expect(snapshot.bills).toEqual([]);
    expect(snapshot.insurancePolicies).toEqual([]);
    expect(snapshot.goals).toEqual([]);
  });
});
