# Publishing YourOS

Publish a new release from a deliberately selected source tree. Public history
should start with a clean initial commit. Keep development history and issue
exports in private storage.

- Include the source, workbook template, synthetic examples, licenses and blank
  `web/.env.example`. Exclude live configuration, credentials, personal records,
  private links, build products, dependencies and browser test artifacts.
- Scan the exact tree and commit metadata for personal data and secrets. Keep the
  setup prompt free of installation-specific names and links.
- Run the setup tests, web lint, typecheck, unit tests, production build and
  browser smoke tests. Review the dependency audit and resolve serious findings.
- Verify that the reference app's health endpoint is data-free, dashboard routes
  require access in production, and development previews use synthetic data.
- Rehearse the setup prompt with synthetic data. Report which capabilities were
  exercised. Verify the selected workspace's access controls before connecting
  anyone's live Sheet to a dashboard.
