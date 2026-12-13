/**
 * "Now" for the app. Real time, except on a test run: YOUROS_SIMULATED_NOW (an ISO timestamp)
 * moves the clock so the 24/12 rollover can be rehearsed on a copy of the Sheet.
 * It is refused on the production deployment and unless YOUROS_SHEET_ID selects a test copy.
 */
export function resolveNow(env: Record<string, string | undefined>, real: Date = new Date()): Date {
  const simulated = env.YOUROS_SIMULATED_NOW?.trim();
  if (!simulated) return real;
  if (env.NODE_ENV === "production" || env.VERCEL_ENV === "production") throw new Error("YOUROS_SIMULATED_NOW must not be set on the production deployment.");
  if (!env.YOUROS_SHEET_ID?.trim()) {
    throw new Error("YOUROS_SIMULATED_NOW is only allowed together with YOUROS_SHEET_ID (a test copy).");
  }
  const date = new Date(simulated);
  if (Number.isNaN(date.getTime())) throw new Error("YOUROS_SIMULATED_NOW is not a valid timestamp.");
  return date;
}

export const appNow = (): Date => resolveNow(process.env);
