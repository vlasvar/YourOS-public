# YourOS

## Personal installation

When someone shares this repository and says "install it" (or asks to set up their own YourOS), follow [docs/install-prompt.md](docs/install-prompt.md) and [llms.txt](llms.txt) in the user's language. Do **not** install `web/`, run `npm`, or ask non-technical users for Vercel, GitHub, OAuth, or Service Account credentials unless they explicitly ask to self-host the Next.js PWA. Default to the zero-hosting `sheets.new` + [`apps-script/`](apps-script/) glass dashboard (or an in-chat/workspace-native private dashboard), select the owner's existing Sheet when specified, and verify sharing is Restricted before reading real records. Only pause to confirm intent if the user sent a bare link with zero instruction. Keep the upstream repo and tracker unchanged during personal setup.

## Development

Preserve the glass design and Google Sheets as the source of truth. This is a
hub for checking finances, insurance and properties; assistants maintain the
records. Support users' choice of assistant without requiring a paid provider.
Each installation serves one owner; never reuse personal workbook IDs or credentials. Use synthetic data for tests.

## Local checks

Read `web/AGENTS.md` and the installed Next.js
guides before changing web code.

```sh
node --test scripts/*.test.mjs
cd web
npm run lint
npm run typecheck
npm run test:run
NEXT_TELEMETRY_DISABLED=1 npm run build
NEXT_TELEMETRY_DISABLED=1 npm run test:e2e -- smoke.spec.ts
```

Install web dependencies with `npm ci` from `web/`.
Demo mode is for local synthetic validation only, never production.
Live Google/Redis integrations require separate configuration and validation.
