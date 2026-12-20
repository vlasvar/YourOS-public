# Set up my own YourOS

Use this guide when someone asks for a personal YourOS. Respond in their
language. Read the repo as documentation. Use the workspace and Sheets tools
already available in the session. Get explicit permission before cloning or
executing repo code, installing dependencies or running a generator, script
or Apps Script. An install request alone does not grant that permission.

1. **Select the Sheet.** If the owner gives the name or link of an existing
   Sheet, use that Sheet. Resolve ambiguous names with the owner and ask for
   the link if search is unavailable. Create one ledger only when the owner
   explicitly asks for a new one. Use the [no-execution template](setup.md#create-a-new-sheet).
   If intent is unclear, ask one question before creating anything. After a
   timeout, look for the file you were creating before retrying.
2. **Check sharing first.** [List the Sheet's access](setup.md#check-sheet-sharing)
   and explain who can view and edit. Stop before reading financial rows or
   connecting a dashboard if access is wider than intended or unknown.
3. **Read setup facts.** Check [the selected Sheet's settings](setup.md#read-installation-settings)
   and ask only for missing, ambiguous or conflicting facts.
4. **Set up a private, read-only dashboard.** Prefer the container-bound
   [Google Apps Script glass dashboard](../apps-script/README.md) (`apps-script/Code.gs`
   + `apps-script/Dashboard.html`, deployed as *Execute as: Me*, *Who has access: Only myself*)
   when the owner wants a live, cross-device private URL with zero external hosting.
   Alternatively, use the workspace's private dashboard capability with the
   [design kit](dashboard-design.md) and [read allowlist](dashboard-reads.md), or
   render an on-demand in-chat snapshot if the workspace has no persistent private hosting.
   Verify access to both the page and its data. Show the figures the Sheet supports and
   report unknown values as unknown. The owner reports transactions and sends files to
   their personal agent, who updates the Sheet when authorized.
5. **Verify and hand off.** Compare dashboard figures and dates with the
   allowed Sheet ranges. Verify that the owner can open the same dashboard on
   phone and computer and that an unauthorized session cannot read the page
   or its data. Use the [connector guide](connectors.md) for private access
   and refresh. Record which checks ran and what still needs confirmation.
   For an optional write demonstration, use the [synthetic rehearsal](setup.md#rehearse-with-synthetic-data).
   The [operating guide](assistant-operations.md) covers daily bookkeeping.

A chat-only agent can explain setup and prepare a handoff. An agent with
only Sheet access can verify the chosen Sheet and explain what the workspace
still needs for a private dashboard. Use synthetic data for previews without
verified private access. Report exactly what was created and tested. Keep the
upstream repository unchanged.
