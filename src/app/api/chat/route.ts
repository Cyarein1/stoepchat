import { after } from "next/server";
import { logError } from "@/lib/alerts/log-error";
import { askBot } from "@/lib/ai/ask";
import { loadEarlier } from "@/lib/chat/history";
import { replyToCustomer } from "@/lib/chat/reply";
import { chatStore, findChatBusiness, openConversation } from "@/lib/chat/store";
import { prepareEscalation } from "@/lib/escalation/prepare";
import { isWithinLimit, visitorKey } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { chatRequestSchema, type ChatResponse } from "@/lib/validation/chat";

export const maxDuration = 60;

/** A customer asks a question. Public, so everything in it is untrusted. */
export async function POST(request: Request) {
  const body = chatRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail(400, "Please type a question of up to 500 characters.");
  const { slug, token, question } = body.data;

  try {
    const business = await findChatBusiness(slug);
    if (!business) return fail(404, "This chat isn't available.");

    if (!(await isWithinLimit("visitor", visitorKey(request, business.id)))) {
      return fail(429, "That's a lot of messages. Please wait a minute and try again.");
    }
    if (!(await isWithinLimit("business", business.id))) {
      return fail(429, "This chat is very busy. Please try again later.");
    }

    const db = createSupabaseAdminClient();
    const conversation = await openConversation(business.id, token);
    const reply = await replyToCustomer(question, {
      ...chatStore(business.id, conversation.id),
      answer: async (text) =>
        askBot(db, business, text, await loadEarlier(db, { businessId: business.id, conversationId: conversation.id, question: text })),
      onAnswerError: (error) => logFailure("chat_answer_failed", business.id, error),
    });

    if (reply.kind === "handover") after(() => prepareEscalation(reply.escalationId));

    // Built field by field, so internal ids and reasons can never slip out.
    const response: ChatResponse =
      reply.kind === "answer"
        ? { kind: "answer", token: conversation.token, text: reply.text, sourceTitles: reply.sourceTitles }
        : {
            kind: "handover",
            token: conversation.token,
            text: reply.text,
            needsContact: !conversation.hasContact,
          };
    return Response.json(response);
  } catch (error) {
    logFailure("chat_failed", slug, error);
    return fail(500, "Something went wrong. Please try again.");
  }
}

function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

/** Logs what broke, never what the customer wrote. */
function logFailure(event: string, business: string, error: unknown) {
  const { message, status, code } = error as { message?: string; status?: number; code?: string | null };
  // OpenAI errors can quote the request, so for those only the status and code are
  // kept. The code says, for example, that the spending limit is reached.
  logError(event, { business, ...(status ? { status, code } : { message }) });
}
