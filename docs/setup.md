# Personal setup guide

Use the [setup prompt](install-prompt.md) to set up one person's YourOS.
The owner talks to their personal agent, the agent maintains the owner's
private Sheet, and the dashboard reads it.

## Set up the workbook

Start with the user's existing authorized Google Sheets connection, if
available. Create a fresh private workbook using the
[workbook contract](workbook.md). Use a dedicated private Drive folder for
statements, insurance, properties and investments if the owner plans to share
documents with their agent. Keep sharing restricted and verify ownership.

If the agent can run commands, generate the empty workbook definition:

```sh
node scripts/workbook-template.mjs Alex 2030-01-01 2030-01-11 UTC
```

Substitute the owner's values. Submit the JSON through an authorized Sheets
connection or use it to create the workbook and named ranges in the browser.
For an authorized Apps Script setup, the repo can also generate a script that
creates the folder and workbook:

```sh
node scripts/drive-setup.mjs Alex 2030-01-01 2030-01-11 UTC AlexOS > YourOS.gs
```

Review the script and permissions before running `setupYourOS` in a new private
Apps Script project. If interrupted, inspect the existing files and use the same
project and arguments to resume. Verify the Today tab and its eleven named ranges.
Keep identifiers in the owner's private workspace.

## Choose a private dashboard surface

Use the workspace's private dashboard or site feature when it can stay
available across devices, read the selected Sheet securely, and limit access to
the owner. If any of these are missing, keep the agent and Sheet working and
hand off the dashboard. The owner can still review the design with synthetic
data in a preview.

A dashboard can read through the platform's authorized connection or through a
server-side integration with read access scoped to the selected Sheet. Verify
that the connection refreshes after agent updates, and test with a second
account or signed-out session. Protect the underlying data requests as well as
the visible page. Keep Sheet identifiers, credentials, real records and profile
photos out of public assets. Disable built-in email and calendar integrations
for this setup. Statements or screenshots can go directly to the owner's agent.

## Use the bundled app as the reference

Run the [local demo](../README.md#demo) with synthetic data or use its components
as the design reference. The bundled Next.js app currently uses owner-only
Google sign-in for a live deployment and a server-side Google service account
for Sheets. For a live copy in another environment, adapt and test its access
checks and Sheet connection to use that environment's private mechanisms.
Keep signed-out requests away from private loaders and protect every action
that can read or write private data. A local demo or a successful build
establishes neither live access nor data isolation.
