# Set up my own YourOS

Follow this guide when someone shares this repository and asks you to set up
their own YourOS. Respond in their language. If all they sent was a bare link,
confirm what they want before creating resources.

## What to build

> Give me a private dashboard like the one in this repository. I'll tell you
> about expenses and expected income or send you screenshots and statements.
> Keep my own Google Sheet up to date. I want to open my dashboard from my
> phone or computer to check balances, spending and my budget.

Each person gets an independent installation. The personal agent maintains the
records and the dashboard reads them. Use Google Sheets as the supported storage
for this setup. Use the private dashboard tools available in your environment.

## Set it up

1. **Check your tools.** Verify that you can read the repo, reach the user's
   Google Sheets account through an approved connection, and create a private
   dashboard that stays available across devices. A temporary preview is useful
   for reviewing design with sample data. Ask for permissions only through the
   service's own approval flow. Use no other person's account, workbook or
   credentials. Describe any missing capability in plain language.
2. **Create or select the user's private Sheet.** Ask what name they want on the
   dashboard and suggest a title such as MariaOS. Collect the currency, time zone
   and pay cycle needed for calculations. Use the [setup guide](setup.md) and
   [workbook contract](workbook.md). Create an empty workbook unless the user
   chooses an existing one and authorizes its use. Start with balances and bills
   the user knows. Preserve unknown values, formulas and stable record IDs.
3. **Build the dashboard.** Start with the workspace's private site or dashboard
   capability if available. Use the [existing glass components](../web/src/components/glass/)
   and [dashboard screens](../web/src/app/(command-center)/) as the design
   reference. Reuse the components where supported. Keep the glass cards, clear
   financial figures, bottom navigation and mobile layout. Use the owner's chosen
   name and an optional photo they supply for the private profile. Use initials
   when they skip the photo. Keep labels readable and check the layout at phone
   and desktop widths. Provide views
   for balances, spending, bills and monthly and yearly budgets. Show when
   figures last changed. This is a place to check in. The user's agent conversation
   is where they report transactions, send files and correct records.
4. **Connect and verify.** Read the selected private Sheet through the workspace's
   authorized data connection or a private server-side connection. Keep Sheet
   data and credentials out of public HTML, scripts and assets. Use the workspace's
   private access controls if available. Google access for Sheets is a separate
   permission, and recipients need no Google OAuth setup for dashboard sign-in
   on this route. Check the owner can open the same dashboard on phone and computer.
   Check that a signed-out visitor or another account cannot read the page or its data.
   Rehearse a synthetic expense and a matching statement: one entry, the right
   balances and figures updated from the Sheet. Use the values in the
   [workbook contract](workbook.md) to check the arithmetic.
5. **Leave the user with a routine.** Share the verified private dashboard link
   and tell them to keep reporting expenses, income and bills to you. Use the
   [operating guide](assistant-operations.md) to handle screenshots, statements,
   reconciliation and evidence. Keep the selected resources and preferences in
   the user's private workspace so another authorized agent can take over.

## When a capability is missing

If you can maintain the Sheet, start there with permission and hand off the
dashboard work to a tool or agent with private viewing and a supported data
connection. If you can only build a preview, use synthetic data. If you have
chat only, give a short handoff with the verified steps, chosen preferences and
missing capabilities. Leave secrets and financial records out of handoff text.
Report exactly what was created and tested. Keep the upstream repo unchanged.
