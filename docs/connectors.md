# Connectors, refresh and access checks

Discover the available methods in the actual agent session. Use the owner's
approved connection and map the tools it exposes to these Google API methods.

| Job | Google Workspace method |
| --- | --- |
| Find an existing Sheet by name | Drive `files.list` filtered by the name, Sheets MIME type and `trashed=false`. Page results and disambiguate by owner/folder. |
| Read workbook structure | Sheets `spreadsheets.get` with `includeGridData=false` and fields for title, locale, time zone, tab IDs/titles and named ranges. |
| Read dashboard values | Sheets `spreadsheets.values.batchGet` with the selected `spreadsheetId`, explicit `ranges`, `valueRenderOption=UNFORMATTED_VALUE` and `dateTimeRenderOption=SERIAL_NUMBER`. If only `spreadsheets.values.get` is exposed, call it for each range. |
| Create a requested new Sheet | Sheets `spreadsheets.create`, or import the XLSX from the UI. To finish a blank file, use `spreadsheets.batchUpdate` for `addSheet` and `addNamedRange` and `spreadsheets.values.batchUpdate` for starter cells. |
| Inspect file access | Drive `permissions.list` with `fileId`, `supportsAllDrives=true`, all pages and fields for permission type, role, principal and inherited details. Use `includePermissionsForView=published` where supported and check Publish to web in Sheets if needed. |
| Record a user-authorized update | The owner's agent uses `spreadsheets.values.append` for a new record or `spreadsheets.values.update` for a verified existing row, under the [operating guide](assistant-operations.md). The dashboard uses read-only access. |

The Sheet ID is between `/d/` and the next slash in its link. Keep it in the
authorized connector or private server settings. Keep it out of reusable
prompts, public URLs, client bundles, screenshots and commits.

Read current allowed values on open or manual refresh. Verify any background
refresh before claiming it works. Display the source date separately from
the last successful fetch. Mark cached figures stale if the connection
fails. Public CSV and publish-to-web links are unsuitable for private records.

Verify owner access from phone and computer through direct testing or owner
confirmation. Try the page and its data request in a signed-out window.
A login or access-denied screen is expected, with no ledger payload. Test
a different unauthorized account if available. If you can only inspect
private settings, report that and ask the owner to verify in another session.

A chat-only session can explain setup and hand off. A session with Sheet access
alone may inspect or maintain the ledger with permission. Private, persistent
dashboard publishing must be available separately.

References: [Sheets REST operations](https://developers.google.com/workspace/sheets/api/reference/rest)
and [Drive sharing and permission inheritance](https://developers.google.com/workspace/drive/api/guides/manage-sharing).
