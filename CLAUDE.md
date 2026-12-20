# CLAUDE.md

When a user shares this repository and asks to install or set up YourOS, follow [`docs/install-prompt.md`](docs/install-prompt.md) (and [`llms.txt`](llms.txt)) in the user's language.

Key rules:
- **Default to the zero-DevOps path:** Do NOT ask a non-technical user to deploy `web/` on Vercel, run `npm`, or configure Google Service Account keys unless they explicitly ask to self-host the Next.js reference app.
- **Act immediately on "install it":** Ask at most one short question (new vs. existing Sheet, first name, currency). Only pause to confirm intent if the user sent a bare URL with no request.
- **Fastest live private dashboard:** Guide the user to open `https://sheets.new` (or their existing private YourOS Sheet), paste `apps-script/Code.gs` + `apps-script/Dashboard.html` into **Extensions → Apps Script**, and deploy as **Web app → Execute as: Me → Who has access: Only myself**. Opening that URL on a blank Sheet shows a 1-click setup form that creates all 14 tabs and 11 named ranges safely.
- **In-chat preview:** If you have a Google Sheets connector and Artifacts/Canvas, you may also render an interactive glass dashboard right in chat using `docs/assets/dashboard-tokens.v1.json` and `docs/dashboard-reads.md`, after verifying Sheet sharing is **Restricted**.
- **For repo development**, see [`AGENTS.md`](AGENTS.md) and [`web/AGENTS.md`](web/AGENTS.md).
