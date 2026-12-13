import "server-only";

import { google } from "googleapis";

import { getServerEnv } from "@/lib/env";
import { createGoogleTokenStore } from "@/lib/integrations/token-store";

export async function createUserGoogleAuth() {
  const tokenStore = createGoogleTokenStore();
  if (!tokenStore) throw new Error("Google integrations are not configured");
  const refreshToken = await tokenStore.getRefreshToken();
  if (!refreshToken) throw new Error("Connect Google services to continue");
  const env = getServerEnv();
  const client = new google.auth.OAuth2(env.authGoogleId, env.authGoogleSecret);
  client.setCredentials({ refresh_token: refreshToken });
  return client;
}
