import "server-only";

import { generateObject } from "ai";
import { z } from "zod";

import type { ExtractedBill, GmailBillMessage } from "@/lib/bill-intake/types";

const extractionSchema = z.object({
  bill: z.string().min(1).nullable(),
  dueDate: z.iso.date().nullable(),
  amount: z.number().positive().nullable(),
  currency: z.literal("EUR").nullable(),
});

export interface BillAiExtractor {
  extract(message: GmailBillMessage, known: ExtractedBill): Promise<Partial<ExtractedBill> | null>;
}

export class GatewayBillAiExtractor implements BillAiExtractor {
  async extract(message: GmailBillMessage): Promise<Partial<ExtractedBill> | null> {
    try {
      const result = await generateObject({
        model: "openai/gpt-5-mini",
        schema: extractionSchema,
        system: "Extract payment facts only when explicitly present. Never infer an amount or date. Return null fields when missing.",
        prompt: `Subject: ${message.subject}\nBody: ${message.body.slice(0, 10_000)}`,
      });
      return {
        bill: result.object.bill ?? undefined,
        dueDate: result.object.dueDate,
        amount: result.object.amount,
        currency: result.object.currency ?? "EUR",
      };
    } catch {
      return null;
    }
  }
}
