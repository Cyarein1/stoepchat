"use server";

import { z } from "zod";
import { logError } from "@/lib/alerts/log-error";
import type { BotReply } from "@/lib/ai/answer";
import { askBot } from "@/lib/ai/ask";
import { requireBusiness } from "@/lib/auth/session";
import { turnsSchema } from "@/lib/chat/turns";
import type { ChatTurn } from "@/lib/language/follow-up";

const questionSchema = z.string().trim().min(1).max(500);

export type PreviewReply =
  | { kind: "answer"; text: string; sourceTitles: string[] }
  | { kind: "aside"; text: string }
  | Extract<BotReply, { kind: "handover" }>
  | { kind: "error"; message: string };

/** Answers a test question exactly as a customer would see it. Nothing is saved. */
export async function askPreview(input: string, earlierInput: ChatTurn[]): Promise<PreviewReply> {
  const { db, business } = await requireBusiness();
  const question = questionSchema.safeParse(input);
  const earlier = turnsSchema.safeParse(earlierInput);
  if (!question.success) {
    return { kind: "error", message: "Please type a question of up to 500 characters." };
  }

  if (!business.bot_tested_at) {
    // Ticks off the checklist. Not worth failing the test chat over.
    const { error } = await db
      .from("businesses")
      .update({ bot_tested_at: new Date().toISOString() })
      .eq("id", business.id);
    if (error) logError("save_bot_tested_failed", error.code);
  }

  try {
    const reply = await askBot(db, business, question.data, earlier.data ?? []);
    if (reply.kind === "handover") return reply;
    if (reply.kind === "aside") return { kind: "aside", text: reply.text };
    // Chunk ids stay on the server; the browser only needs the titles.
    return { kind: "answer", text: reply.text, sourceTitles: reply.sourceTitles };
  } catch (error) {
    const { code, status } = error as { code?: string; status?: number };
    logError("preview_answer_failed", { businessId: business.id, code, status });
    return { kind: "error", message: "Your bot couldn't answer just now. Please try again." };
  }
}
