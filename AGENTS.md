# YourOS

## Personal installation

For a request to set up a personal YourOS, follow [the setup prompt](docs/install-prompt.md) in the user's language. Use the no-execution path by default, select the owner's existing Sheet when specified, and verify sharing before connecting a private read-only dashboard. The personal agent maintains the records in conversation. The dashboard reads them. Confirm intent if the user sends only a link. Work in the user's own workspace and keep the upstream repo and tracker unchanged during personal setup.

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
