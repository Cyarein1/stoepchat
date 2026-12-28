import "server-only";
import { logError } from "@/lib/alerts/log-error";
import { askBot } from "@/lib/ai/ask";
import { loadEarlier } from "@/lib/chat/history";
import { findSmallTalk } from "@/lib/chat/small-talk";
import { chatStore } from "@/lib/chat/store";
import { prepareEscalation } from "@/lib/escalation/prepare";
import { isWithinLimit } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { WhatsAppError } from "./errors";
import { respond } from "./respond";
import { sendWhatsApp, showTyping } from "./send";
import * as store from "./store";
import { warnOwner } from "./warn-owner";
import { notAvailable, withSources } from "./wording";

/** Long enough for someone who types "Hi", "how much", "for a Polo". */
export const PAUSE = 3000;

/** Answers everything one customer is waiting on. Safe to call twice at once. */
export async function answerCustomer(waiting: store.Waiting): Promise<"answered" | "nothing" | "failed"> {
  const messages = await store.claimMessages(waiting);
  if (messages.length === 0) return "nothing";
  const ids = messages.map(({ id }) => id);
  try {
    const escalationId = await answerMessages(waiting, messages);
    await store.finishMessages(ids);
    // Last, and only once: this emails the owner.
    if (escalationId) await prepareEscalation(escalationId);
    return "answered";
  } catch (error) {
    logError("whatsapp_answer_failed", { business: waiting.businessId, message: (error as Error).message });
    await store.releaseMessages(ids);
    return "failed";
  }
}

type Claimed = Awaited<ReturnType<typeof store.claimMessages>>;

async function answerMessages({ businessId, userId }: store.Waiting, messages: Claimed): Promise<string | null> {
  const business = await store.findWhatsAppBusiness(businessId);
  if (!business.phoneNumberId) return null; // Disconnected in the meantime.
  const last = messages[messages.length - 1];
  const to = { phoneNumberId: business.phoneNumberId, userId, phone: last.phone };

  if (!(await isWithinLimit("whatsappCustomer", `${businessId}:${userId}`))) {
    console.warn("whatsapp_customer_limit", { business: businessId });
    return null;
  }
  // A busy hour is not this customer's fault: the scheduled job tries again.
  if (!(await isWithinLimit("business", businessId))) throw new Error("Too many chats for this business right now");
  if (!business.is_live) {
    await sendWhatsApp(to, notAvailable(business))
      .catch((error) => warnOwner(businessId, { conversationId: null, code: codeOf(error) }));
    return null;
  }

  const name = messages.findLast((message) => message.name)?.name ?? null;
  const chat = await store.openWhatsAppChat(businessId, { userId, phone: last.phone, name, sentAt: last.sent_at });
  if (findSmallTalk(last.body ?? "") !== "nothing") await showTyping(to.phoneNumberId, last.id);

  const db = createSupabaseAdminClient();
  const saved = { business_id: businessId, conversation_id: chat.id };
  return respond(
    messages.map(({ is_text, body }) => ({ isText: is_text, body: body ?? "" })),
    { business, isNew: chat.isNew, state: chat.state },
    {
      reopen: () => store.reopenQuestions(businessId, chat.id),
      async hear(text) {
        const { error } = await db.from("messages").upsert(
          { ...saved, role: "customer", content: text, whatsapp_id: last.id, created_at: last.sent_at },
          { onConflict: "whatsapp_id", ignoreDuplicates: true }, // A second attempt.
        );
        if (error) throw new Error(`Could not save a message: ${error.code}`);
      },
      async say(text, sources) {
        // Not delivered is not lost: the owner sees it marked in the chat.
        let failure: unknown = null;
        const whatsappId = await sendWhatsApp(to, withSources(text, sources?.sourceTitles)).catch((error) => {
          failure = error;
          return null;
        });
        const { error } = await db.from("messages").insert({
          ...saved, role: "bot", content: text, whatsapp_id: whatsappId, is_undelivered: whatsappId === null,
          source_chunk_ids: sources?.sourceChunkIds ?? [], used_calendar: sources?.usedCalendar ?? false,
        });
        // Not an error to try again for: the customer would get it twice.
        if (error) logError("whatsapp_save_failed", { business: businessId, code: error.code });
        if (failure) await warnOwner(businessId, { conversationId: chat.id, code: codeOf(failure) });
      },
      escalate: chatStore(businessId, chat.id).escalate,
      answer: async (question) =>
        askBot(db, { id: businessId, name: business.name }, question, await loadEarlier(db, { businessId, conversationId: chat.id, question })),
      onAnswerError: (error) => logError("chat_answer_failed", {
        business: businessId, status: (error as { status?: number }).status, code: (error as { code?: string | null }).code,
      }),
    },
  );
}

/** Undefined when Meta gave no code, for example when it did not answer in time. */
const codeOf = (error: unknown) => (error instanceof WhatsAppError ? error.code : undefined);

/** Part of the 15-minute job. */
export async function runWhatsAppJob(): Promise<Record<string, number>> {
  const results: Record<string, number> = {};
  for (const result of await Promise.all((await store.findLeftBehind()).map(answerCustomer))) {
    results[`whatsapp_${result}`] = (results[`whatsapp_${result}`] ?? 0) + 1;
  }
  return results;
}
