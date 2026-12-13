import { createLiveBillIntegration } from "@/lib/bill-intake/live";
import type { ScanSummary } from "@/lib/bill-intake/scanner";
import { getIntegrationEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function runBillEmailCron(
  request: Request,
  dependencies: { cronSecret: string; scan: () => Promise<ScanSummary> },
): Promise<Response> {
  if (request.headers.get("authorization") !== `Bearer ${dependencies.cronSecret}`) {
    return Response.json({ ok: false, message: "Unauthorized" }, {
      status: 401,
      headers: { "Cache-Control": "no-store" },
    });
  }
  try {
    const summary = await dependencies.scan();
    return Response.json({ ok: true, ...summary }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false, message: "Bill email scan failed" }, {
      status: 500,
      headers: { "Cache-Control": "no-store" },
    });
  }
}

export async function GET(request: Request) {
  const env = getIntegrationEnv();
  if (!env) {
    return Response.json({ ok: false, message: "Integration not configured" }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
  return runBillEmailCron(request, {
    cronSecret: env.cronSecret,
    scan: async () => (await createLiveBillIntegration()).scanner.scan(),
  });
}
