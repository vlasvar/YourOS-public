# Set up my own YourOS (AI Installer Playbook)

Use this guide whenever a user shares this repository and says **"install it"**
(or asks for their own YourOS). Respond in the user's language. Only pause to
confirm intent if the user sent a bare URL with zero instruction.

## Golden Rules

1. **Zero DevOps by default.** Do **NOT** install `web/`, run `npm`, or ask a
   non-technical user to set up Vercel, GitHub, Google Cloud OAuth, or a
   Service Account key—unless they explicitly ask to self-host the optional
   Next.js PWA.
2. **Never invent or overwrite data.** Never touch an existing Sheet without
   checking its sharing first and confirming what the user wants. Keep unknown
   balances as `UNKNOWN` (`—`), never `0`.
3. **Ask at most ONE short question to start** (skip anything the user already
   provided): *"Are we creating a new YourOS Google Sheet or connecting an
   existing one? Also share your first name and currency (for example, Alex,
   EUR)."*

## Fast Install Paths (Pick Based on Your Tools)

### Path A — Universal Zero-Hosting Dashboard (Recommended for every AI)

Works with **any** AI (Claude, ChatGPT, Gemini, Antigravity, even chat-only)
and gives the user a permanent, live, owner-only URL on phone and computer with
\$0 hosting:

1. **Open a private Google Sheet:**
   - **New setup:** Have the user open **https://sheets.new** (instant blank
     private Sheet in their own Google account—no `.xlsx` download needed).
   - **Existing Sheet:** Use the owner's selected Sheet after [checking sharing](setup.md#check-sheet-sharing)
     is **Restricted** (never modify an existing Sheet during setup).
2. **Attach the built-in glass dashboard (60 seconds, once):**
   - In the Sheet, open **Extensions → Apps Script**.
   - Replace `Code.gs` with [`apps-script/Code.gs`](https://raw.githubusercontent.com/vlasvar/YourOS-public/main/apps-script/Code.gs).
   - Click **+** next to *Files* → **HTML** → name it `Dashboard` (`Dashboard.html`)
     and paste [`apps-script/Dashboard.html`](https://raw.githubusercontent.com/vlasvar/YourOS-public/main/apps-script/Dashboard.html).
   - Click **Save**, then **Deploy → New deployment → Web app**:
     - **Execute as:** `Me`
     - **Who has access:** `Only myself`
3. **One-click initialize & bookmark:**
   - When the user opens their private Web App URL on a blank `sheets.new`
     Sheet, YourOS automatically shows a **Welcome Setup card** — one click
     creates all 14 tabs (`Today`, `Setup`, `Transactions`, `Accounts`,
     `Budget`, `Schedule`, `Obligations`, `Insurance`, `Cases`, `INBOX`,
     `Properties`, `Portfolio`, `Portfolio_Log`, `Document_Index`) and all 11
     `cos_*` named ranges safely.
   - On an existing YourOS Sheet, it opens straight into the read-only
     dashboard without changing a single cell.
   - Have the user bookmark the URL on their phone and computer.

### Path B — In-Chat Dashboard (Claude Artifacts / Gemini Canvas / ChatGPT Canvas)

If your session has a Google Sheets connector and an interactive UI canvas:

1. Verify the selected Sheet's sharing is **Restricted** ([setup.md](setup.md#check-sheet-sharing)).
   If creating a new Sheet via connector, use [`templates/workbook-template.v1.json`](https://raw.githubusercontent.com/vlasvar/YourOS-public/main/templates/workbook-template.v1.json)
   (or have the user import [`templates/your-os-starter.v1.xlsx`](https://raw.githubusercontent.com/vlasvar/YourOS-public/main/templates/your-os-starter.v1.xlsx)).
2. Read only the allowed ranges in [dashboard-reads.md](dashboard-reads.md)
   (including `Budget!K5:K` and `Schedule!A2:A` so linked obligations are never
   counted twice).
3. Render the glass dashboard right in chat using [dashboard-design.md](dashboard-design.md)
   and [`dashboard-tokens.v1.json`](https://raw.githubusercontent.com/vlasvar/YourOS-public/main/docs/assets/dashboard-tokens.v1.json).
4. Also offer **Path A** if the user wants a permanent live URL they can open
   from their phone home screen without opening a chat.

### Path C — Workspace-Native Private Hosting (Optional)

If your agent environment provides built-in private web hosting with owner-only
authentication, you may deploy a private read-only dashboard there—still
following [dashboard-reads.md](dashboard-reads.md) and verifying that signed-out
visitors and other accounts cannot access the page or its data.

## After Setup: Daily Routine

Tell the user they are ready! From now on they just message you in plain
language (*"I paid €2.80 for coffee"*, *"Here's my bank statement"*, *"Here's
my car insurance PDF"*, *"Here's my apartment lease"*), and you update their
private Sheet following [assistant-operations.md](assistant-operations.md) and
[workbook.md](workbook.md). Keep the upstream repository unchanged.
