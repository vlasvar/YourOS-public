import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    exclude: ["e2e/**", "node_modules/**", ".next/**"],
    maxWorkers: 4,
    testTimeout: 15_000,
    // Unit tests never inherit demo mode from the shell or CI; tests that need it stub it.
    env: { COMMAND_CENTER_DEMO: "false", NEXT_PUBLIC_YOUROS_PAYDAY_RULE: "greek-working-day", YOUROS_LEGACY_PAYROLL: "true", YOUROS_GOOGLE_AUTOMATIONS: "true", YOUROS_STATEMENTS_FOLDER_ID: "synthetic_statements_folder", NEXT_PUBLIC_YOUROS_FIRST_NAME: "Alex", NEXT_PUBLIC_YOUROS_TIME_ZONE: "Europe/Athens", YOUROS_SHEET_ID: "synthetic_test_workbook_000000000" },
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      "server-only": path.resolve(import.meta.dirname, "./src/test/server-only.ts"),
    },
  },
});
