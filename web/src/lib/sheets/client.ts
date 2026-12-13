import { resolveRegisterId } from "@/lib/active-register/model";
import "server-only";

import { google, type sheets_v4 } from "googleapis";

import { getServerEnv } from "@/lib/env";

export type SheetsClient = sheets_v4.Sheets;

/** The app's Google Sheets client (service account). Every write still goes through the write guard. */
export function createSheetsClient(): SheetsClient {
  resolveRegisterId(process.env);
  const env = getServerEnv();
  const auth = new google.auth.JWT({
    email: env.googleServiceAccountEmail,
    key: env.googlePrivateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  return google.sheets({ version: "v4", auth });
}
