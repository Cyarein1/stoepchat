import "server-only";
import { logError } from "@/lib/alerts/log-error";
import { suggestReply } from "@/lib/ai/draft";
import { findInformation } from "@/lib/ai/information";
import { generateDraft, generateFollowUp, generateTranslation } from "@/lib/ai/openai";
import { loadEarlier } from "@/lib/chat/history";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { loadEscalation, notifyDependencies } from "./store";
import { notifyOwner } from "./workflow";

/**
 * Runs after the customer has their answer, so they do not wait for it: writes
 * a suggested reply, then emails the owner. Neither depends on the other.
 */
export async function prepareEscalation(id: string): Promise<void> {
  const db = createSupabaseAdminClient();
  const escalation = await loadEscalation(db, id);
  if (!escalation) return;

  try {
    // The same chat as when it was asked, so the draft is about the same thing.
    const earlier = await loadEarlier(db, {
      businessId: escalation.business.id, conversationId: escalation.conversationId,
      question: escalation.question, askedAt: new Date(escalation.createdAt),
    });
    const suggestion = await suggestReply(
      { businessName: escalation.business.name, question: escalation.question, earlier },
      {
        retrieve: (text) => findInformation(db, escalation.business.id, text),
        generate: generateDraft,
        translate: generateTranslation,
        connect: generateFollowUp,
      },
    );
    // Only while pending, so a slow draft cannot change one already answered.
    await db
      .from("escalations")
      .update(suggestion)
      .eq("id", id)
      .eq("status", "pending");
    escalation.questionEnglish = suggestion.question_english;
  } catch (error) {
    logError("draft_reply_failed", { id, status: (error as { status?: number }).status });
  }

  const result = await notifyOwner(notifyDependencies(), escalation);
  console.info("escalation_created", { id, reason: escalation.reason, ownerEmail: result });
}
