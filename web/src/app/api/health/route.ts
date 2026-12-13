import { NextResponse } from "next/server";

/**
 * Public liveness probe. It must never read the owner's Sheet or return
 * any data derived from it; register health is checked behind sign-in.
 */
export async function GET() {
  return NextResponse.json({ service: "YourOS", status: "ok" });
}
