import { afterEach, expect, it, vi } from "vitest";
import { requirePageOwner } from "./page-owner";

const session = vi.hoisted(() => vi.fn());
vi.mock("next-auth", () => ({ getServerSession: session }));
vi.mock("next/navigation", () => ({ redirect: (url:string) => { throw Error(url); } }));
afterEach(() => { vi.unstubAllEnvs(); session.mockReset(); });

it("authorizes only the configured owner before loading a private page", async () => {
  vi.stubEnv("ALLOWED_GOOGLE_EMAIL","sam@example.com");
  session.mockResolvedValueOnce(null)
    .mockResolvedValueOnce({user:{email:"someone@example.com"}})
    .mockResolvedValueOnce({user:{email:"sam@example.com"}});
  await expect(requirePageOwner()).rejects.toThrow("/sign-in");
  await expect(requirePageOwner()).rejects.toThrow("/sign-in");
  await expect(requirePageOwner()).resolves.toMatchObject({user:{email:"sam@example.com"}});
});
