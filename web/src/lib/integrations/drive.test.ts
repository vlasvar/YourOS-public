import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { jwt, driveFactory } = vi.hoisted(() => ({ jwt: vi.fn(), driveFactory: vi.fn() }));
vi.mock("googleapis", () => ({ google: { auth: { JWT: jwt }, drive: driveFactory } }));

import { statementDateFromName } from "@/lib/insights/statement-freshness";

import { DRIVE_PAGE_SIZE, listStatementFiles, STATEMENTS_FOLDER_ID, type DriveClient } from "./drive";

const fake = (list: DriveClient["files"]["list"]): DriveClient => ({ files: { list } });

describe("listStatementFiles", () => {
  beforeEach(() => { vi.stubEnv("COMMAND_CENTER_DEMO", ""); });
  afterEach(() => { vi.unstubAllEnvs(); jwt.mockClear(); driveFactory.mockClear(); });

  it("lists metadata only, newest first, 25 per page, in the statements folder", async () => {
    const list = vi.fn().mockResolvedValue({ data: { files: [
      { id: "f1", name: "a_(2026-11-13)_.csv", modifiedTime: "2026-11-16T07:00:00Z", createdTime: "2026-11-16T06:59:00Z" },
      { id: null, name: "broken" },
      { id: "f2", name: "b", modifiedTime: null },
    ] } });
    const res = await listStatementFiles(fake(list));
    expect(res).toEqual({ status: "ok", files: [
      { id: "f1", name: "a_(2026-11-13)_.csv", modifiedTime: "2026-11-16T07:00:00Z", createdTime: "2026-11-16T06:59:00Z" },
      { id: "f2", name: "b", modifiedTime: null, createdTime: null },
    ] });
    const params = list.mock.calls[0][0];
    expect(params.q).toContain(`'${STATEMENTS_FOLDER_ID}' in parents`);
    expect(params.orderBy).toBe("modifiedTime desc");
    expect(params.pageSize).toBe(DRIVE_PAGE_SIZE);
    expect(DRIVE_PAGE_SIZE).toBe(25);
    expect(params.fields).toBe("files(id,name,modifiedTime,createdTime)");
  });

  it("returns an empty list for an empty folder", async () => {
    expect(await listStatementFiles(fake(vi.fn().mockResolvedValue({ data: {} })))).toEqual({ status: "ok", files: [] });
  });

  it.each([403, 404])("maps HTTP %i to no-access", async (code) => {
    expect(await listStatementFiles(fake(vi.fn().mockRejectedValue(Object.assign(new Error("x"), { code }))))).toEqual({ status: "no-access" });
    expect(await listStatementFiles(fake(vi.fn().mockRejectedValue(Object.assign(new Error("x"), { response: { status: code } }))))).toEqual({ status: "no-access" });
  });

  it("rethrows other errors", async () => {
    await expect(listStatementFiles(fake(vi.fn().mockRejectedValue(Object.assign(new Error("boom"), { code: 500 }))))).rejects.toThrow("boom");
  });

  it("in demo mode returns fixtures and constructs no Google client", async () => {
    vi.stubEnv("COMMAND_CENTER_DEMO", "true");
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("VERCEL_ENV", "");
    const list = vi.fn();
    const res = await listStatementFiles(fake(list));
    expect(res.status).toBe("ok");
    if (res.status === "ok") {
      expect(res.files.length).toBeGreaterThan(0);
      expect(statementDateFromName(res.files[0].name)).not.toBeNull();
    }
    expect(list).not.toHaveBeenCalled();
    expect(jwt).not.toHaveBeenCalled();
    expect(driveFactory).not.toHaveBeenCalled();
  });
});
