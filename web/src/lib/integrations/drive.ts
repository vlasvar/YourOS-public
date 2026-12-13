import "server-only";

import { google } from "googleapis";

import { getServerEnv } from "@/lib/env";
import { athensToday } from "@/lib/insights/dates";
import { demoStatementFiles } from "@/lib/insights/demo-fixtures";
import { isCommandCenterDemo } from "@/lib/demo-mode";

/** Statements folder. Only file metadata is ever read; statements are never downloaded. */
export const STATEMENTS_FOLDER_ID = process.env.YOUROS_STATEMENTS_FOLDER_ID?.trim() || "";
export const DRIVE_METADATA_SCOPE = "https://www.googleapis.com/auth/drive.metadata.readonly";
export const DRIVE_PAGE_SIZE = 25;

export type DriveFileMeta = { id: string; name: string; modifiedTime: string | null; createdTime: string | null };
export type DriveListing = { status: "ok"; files: DriveFileMeta[] } | { status: "no-access" };

/** The slice of the Drive v3 client this module uses (lets tests pass a fake). */
export type DriveClient = {
  files: {
    list(params: Record<string, unknown>): Promise<{ data: { files?: Array<{ id?: string | null; name?: string | null; modifiedTime?: string | null; createdTime?: string | null }> | null } }>;
  };
};

export function createDriveClient(): DriveClient {
  const env = getServerEnv();
  const auth = new google.auth.JWT({
    email: env.googleServiceAccountEmail,
    key: env.googlePrivateKey,
    scopes: [DRIVE_METADATA_SCOPE],
  });
  return google.drive({ version: "v3", auth }) as unknown as DriveClient;
}

const statusOf = (error: unknown): number | null => {
  const e = error as { code?: unknown; status?: unknown; response?: { status?: unknown } };
  for (const v of [e?.code, e?.status, e?.response?.status]) {
    const n = Number(v);
    if (Number.isInteger(n) && n >= 100) return n;
  }
  return null;
};

/** Newest first, 15 files. 403/404 (folder not shared / missing) is `{status:'no-access'}`; other errors throw. */
export async function listStatementFiles(client?: DriveClient): Promise<DriveListing> {
  if (isCommandCenterDemo()) {
    return { status: "ok", files: demoStatementFiles(athensToday(new Date())).slice(0, DRIVE_PAGE_SIZE) };
  }
  if (!STATEMENTS_FOLDER_ID) return { status: "no-access" };
  if (!/^[A-Za-z0-9_-]+$/.test(STATEMENTS_FOLDER_ID)) throw new Error("Invalid statements folder id");
  try {
    const drive = client ?? createDriveClient();
    const res = await drive.files.list({
      q: `'${STATEMENTS_FOLDER_ID}' in parents and trashed = false`,
      orderBy: "modifiedTime desc",
      pageSize: DRIVE_PAGE_SIZE,
      fields: "files(id,name,modifiedTime,createdTime)",
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    });
    const files = (res.data.files ?? [])
      .filter((f) => f.id && f.name)
      .map((f) => ({ id: f.id as string, name: f.name as string, modifiedTime: f.modifiedTime ?? null, createdTime: f.createdTime ?? null }));
    return { status: "ok", files };
  } catch (error) {
    const status = statusOf(error);
    if (status === 403 || status === 404) return { status: "no-access" };
    throw error;
  }
}
