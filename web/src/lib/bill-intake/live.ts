import "server-only";

import { google } from "googleapis";

import { GatewayBillAiExtractor } from "@/lib/bill-intake/ai-extractor";
import { GoogleGmailClient } from "@/lib/bill-intake/gmail-client";
import { SheetsBillIntakeRepository } from "@/lib/bill-intake/repository";
import { BillEmailScanner } from "@/lib/bill-intake/scanner";
import { BillIntakeService } from "@/lib/bill-intake/service";
import { createUserGoogleAuth } from "@/lib/integrations/google-oauth";
import { ActiveRegisterRepository } from "@/lib/active-register/repository";
import { CommandCenterService } from "@/lib/sheets/service";

export async function createLiveBillIntegration() {
  const auth = await createUserGoogleAuth();
  const sheets = new ActiveRegisterRepository();
  const intake = new SheetsBillIntakeRepository(sheets);
  const finance = new CommandCenterService(sheets);
  const gmail = new GoogleGmailClient(google.gmail({ version: "v1", auth }));
  return {
    intake,
    scanner: new BillEmailScanner(
      gmail,
      intake,
      async () => (await finance.loadSnapshot()).bills.map((bill) => ({
        provider: bill.provider,
        dueDate: bill.dueDate,
        amount: bill.amount,
      })),
      new GatewayBillAiExtractor(),
    ),
    service: new BillIntakeService(intake, finance, sheets),
  };
}
