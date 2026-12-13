import "server-only";

export type DemoEnvironment = {
  COMMAND_CENTER_DEMO?: string;
  NODE_ENV?: string;
  VERCEL_ENV?: string;
};

/**
 * Demo mode serves the whole app from synthetic fixtures and skips sign-in.
 * It must therefore never be reachable on production.
 *
 *  - never without COMMAND_CENTER_DEMO=true
 *  - never when VERCEL_ENV === "production"
 *  - never in any production build
 *  - only for development or tests
 */
export function isCommandCenterDemo(
  environment: DemoEnvironment = process.env,
) {
  if (environment.COMMAND_CENTER_DEMO !== "true") return false;
  if (environment.VERCEL_ENV === "production") return false;
  return environment.NODE_ENV === "development" || environment.NODE_ENV === "test";
}
