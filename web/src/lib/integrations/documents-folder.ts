import "server-only";

import { isCommandCenterDemo } from "@/lib/demo-mode";

export function getDocumentsFolderUrl(): string {
  const configured = process.env.YOUROS_DRIVE_URL?.trim();
  if (!isCommandCenterDemo() && configured?.startsWith("https://drive.google.com/")) {
    return configured;
  }
  return "https://drive.google.com/";
}
