import "server-only";
import { cache } from "react";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions, isAllowedEmail } from "@/auth";
import { isCommandCenterDemo } from "./demo-mode";

// Next can render pages concurrently with the parent layout. Authorize before
// any private loader runs. React's cache is scoped to the current request.
export const requirePageOwner = cache(async () => {
  if (isCommandCenterDemo()) return null;
  const session = await getServerSession(authOptions);
  if (!isAllowedEmail(session?.user?.email, process.env.ALLOWED_GOOGLE_EMAIL ?? "")) redirect("/sign-in");
  return session;
});
