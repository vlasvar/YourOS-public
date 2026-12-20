# Personal setup guide

Start with the [install prompt](install-prompt.md). If the owner selects an
existing Sheet, review it in read-only mode. Report missing fields without
editing the selected ledger during setup.

## Create a new Sheet

Only create a ledger when the owner explicitly requests one. Choose one route.

- **Import the [blank starter workbook](../templates/your-os-starter.v1.xlsx).**
  In Google Sheets choose **File → Import → Upload → Create new spreadsheet**.
  In Drive, you can also open the file in Sheets and use **File → Save as
  Google Sheets**. Keep the native copy in the owner's restricted My Drive.
  Verify tabs, headers and the eleven named ranges after import. If named
  ranges did not carry over, restore them via **Data → Named ranges** using
  the cell mapping in the versioned JSON. The starter's named values are
  `Today!B1:B11` in the order listed in the workbook contract.
- **Use [versioned workbook JSON](../templates/workbook-template.v1.json).**
  This file contains the tabs, headers, starter values and named ranges.
  Use an authorized Sheets connector to create the requested structure. If
  it creates only a blank Sheet, create it once and use the JSON as the
  instructions for ordinary connector or UI actions. Check actual tab IDs
  from metadata before applying any follow-up API requests.

The starter is empty. Enter only confirmed installation settings.
Use native Sheets dates for the three Today cycle cells and preserve
`UNKNOWN` for amounts lacking evidence. See the [workbook contract](workbook.md).

## Check Sheet sharing

Before reading financial rows or connecting a dashboard, list every page of
[Drive permissions](https://developers.google.com/workspace/drive/api/reference/rest/v3/permissions/list)
for the selected file. Check access inherited from folders or shared drives
and whether the Sheet is published to the web. In the UI, inspect the Share
dialog, General access and any parent or shared-drive access. If the agent
cannot inspect access, ask the owner to check in Drive and report that
confirmation separately.

Tell the owner who can view, comment or edit, and whether access includes a
group, an organization or anyone with the link. Example: “Restricted. You
can edit and the named dashboard reader can view.” Stop before continuing
with real data if access is wider than intended, public or unverified.
Ask the owner to resolve it and then check again. Ask before changing access.

## Read installation settings

Read workbook metadata for title, locale and explicit time zone. If present,
read `Setup!A2:B4` for display name, currency and owner key. Use the Today
cycle dates in the [workbook contract](workbook.md). Use a clear chosen name
in the workbook title if no display name is recorded. Confirm currency from
a declared setting or unambiguous workbook evidence. A locale or inherited
header is insufficient on its own. Ask only for missing or conflicting
facts. One recorded cycle does not establish a recurring payday rule.

## Rehearse with synthetic data

A read-only installation can be verified without a write rehearsal. For a
bookkeeping demonstration, use a separate synthetic workbook or private copy
of a synthetic template. Verify its ID differs from the live ledger before
every write. Seed 100 available, 20 due and 10 reserved with 10 days left.
Record a 2.80 coffee and reconcile a matching synthetic statement. Verify one
expense, 97.20 available, 67.20 free and 6.72 per day. Remove the test rows
or the disposable resource and verify cleanup by reading or listing it.
Never put the rehearsal data in the live ledger.

## Built-in Apps Script dashboard (zero hosting)

For a live, private, cross-device dashboard with no external host, API keys,
or OAuth setup, deploy the container-bound web app in [`apps-script/`](../apps-script/README.md):

1. Open **Extensions → Apps Script** inside the owner's private Google Sheet.
2. Paste [`apps-script/Code.gs`](../apps-script/Code.gs) and add `Dashboard.html`
   from [`apps-script/Dashboard.html`](../apps-script/Dashboard.html).
3. Deploy as a **Web app** with **Execute as: Me** and **Who has access: Only myself**.

Because the script is bound to the owner's Sheet and restricted to *Only myself*,
signed-out visitors and other Google accounts cannot access the page or data,
and the dashboard reads fresh values directly from the Sheet on every load.

## Optional reference app

The [local demo](../README.md#demo) requires permission for execution.
The bundled Next.js app in `web/` has its own live sign-in and Sheets configuration.
The no-execution path uses the built-in Apps Script web app or the selected workspace's private capabilities.
