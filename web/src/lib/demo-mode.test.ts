import { describe, expect, it } from "vitest";

import {
  isCommandCenterDemo,
  type DemoEnvironment,
} from "@/lib/demo-mode";

describe("isCommandCenterDemo", () => {
  const D = "true";
  const cases: Array<{
    label: string;
    environment: DemoEnvironment;
    expected: boolean;
  }> = [
    { label: "flag unset, development", environment: { NODE_ENV: "development" }, expected: false },
    { label: "flag unset, Vercel preview", environment: { NODE_ENV: "production", VERCEL_ENV: "preview" }, expected: false },
    { label: "flag 'false', development", environment: { COMMAND_CENTER_DEMO: "false", NODE_ENV: "development" }, expected: false },
    { label: "local development", environment: { COMMAND_CENTER_DEMO: D, NODE_ENV: "development" }, expected: true },
    { label: "unit test", environment: { COMMAND_CENTER_DEMO: D, NODE_ENV: "test" }, expected: true },
    { label: "no NODE_ENV at all", environment: { COMMAND_CENTER_DEMO: D }, expected: false },
    { label: "vercel dev (development)", environment: { COMMAND_CENTER_DEMO: D, NODE_ENV: "development", VERCEL_ENV: "development" }, expected: true },
    { label: "Vercel preview built in production mode", environment: { COMMAND_CENTER_DEMO: D, NODE_ENV: "production", VERCEL_ENV: "preview" }, expected: false },
    { label: "Vercel preview, NODE_ENV unset", environment: { COMMAND_CENTER_DEMO: D, VERCEL_ENV: "preview" }, expected: false },
    { label: "self-hosted production (no VERCEL_ENV)", environment: { COMMAND_CENTER_DEMO: D, NODE_ENV: "production" }, expected: false },
    { label: "Vercel production", environment: { COMMAND_CENTER_DEMO: D, NODE_ENV: "production", VERCEL_ENV: "production" }, expected: false },
    { label: "Vercel production with non-production NODE_ENV", environment: { COMMAND_CENTER_DEMO: D, NODE_ENV: "development", VERCEL_ENV: "production" }, expected: false },
    { label: "Vercel production, NODE_ENV unset", environment: { COMMAND_CENTER_DEMO: D, VERCEL_ENV: "production" }, expected: false },
    { label: "vercel dev flag with production NODE_ENV", environment: { COMMAND_CENTER_DEMO: D, NODE_ENV: "production", VERCEL_ENV: "development" }, expected: false },
  ];

  it.each(cases)("returns $expected for $label", ({ environment, expected }) => {
    expect(isCommandCenterDemo(environment)).toBe(expected);
  });
});
