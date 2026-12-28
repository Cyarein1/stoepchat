import "server-only";
import { cache } from "react";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ChatHistory } from "@/lib/validation/chat";
import type { ChatDependencies } from "./reply";
import { toHistory } from "./transcript";

// Visitors have no account, so this file uses the admin client, which skips Row
// Level Security. Every query therefore filters by business_id itself.

/** The business behind a chat link. Before go-live only its owner can open it. */
export const findChatBusiness = cache(async (slug: string) => {
  const { data, error } = await createSupabaseAdminClient()
    .from("businesses")
    .select("id, owner_id, name, phone, email, bot_greeting, is_live")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(`Could not load the chat: ${error.code}`);
  if (!data || data.is_live) return data;

  const { data: session } = await (await createSupabaseServerClient()).auth.getClaims();
  return session?.claims.sub === data.owner_id ? data : null;
});

export type Conversation = { id: string; token: string; hasContact: boolean };

/** Continues a visitor's conversation, or starts one if the token is not known. */
export async function openConversation(businessId: string, token?: string): Promise<Conversation> {
  const db = createSupabaseAdminClient();
  if (token) {
    const { data, error } = await db
      .from("conversations")
      .select("id, visitor_email")
      .eq("business_id", businessId)
      .eq("visitor_token", token)
      .maybeSingle();
    if (error) throw new Error(`Could not load the conversation: ${error.code}`);
    if (data) return { id: data.id, token, hasContact: data.visitor_email !== null };
  }
  const { data, error } = await db
    .from("conversations")
    .insert({ business_id: businessId })
    .select("id, visitor_token")
    .single();
  if (error) throw new Error(`Could not start a conversation: ${error.code}`);
  return { id: data.id, token: data.visitor_token, hasContact: false };
}

/** The latest ones. More would make looking up their sources one very long request. */
const MAX_MESSAGES = 50;

/** A visitor's own chat. Only the token opens it, and only at the business it belongs to. */
export async function loadChat(businessId: string, token: string): Promise<ChatHistory | null> {
  const db = createSupabaseAdminClient();
  const { data: chat, error } = await db
    .from("conversations")
    .select("id, status, visitor_email")
    .eq("business_id", businessId)
    .eq("visitor_token", token)
    .eq("channel", "web")
    .maybeSingle();
  if (error) throw new Error(`Could not load the chat: ${error.code}`);
  if (!chat) return null;

  const { data: messages, error: messagesError } = await db
    .from("messages")
    .select("role, content, source_chunk_ids, used_calendar")
    .eq("business_id", businessId)
    .eq("conversation_id", chat.id)
    .order("created_at", { ascending: false })
    .limit(MAX_MESSAGES);
  if (messagesError) throw new Error(`Could not load messages: ${messagesError.code}`);

  const titles = await findTitles(businessId, messages.flatMap((message) => message.source_chunk_ids));
  return toHistory({
    status: chat.status,
    hasContact: chat.visitor_email !== null,
    messages: messages.reverse().map(({ source_chunk_ids, ...message }) => ({
      ...message, titles: source_chunk_ids.flatMap((id) => titles.get(id) ?? []),
    })),
  });
}

/** Information that was deleted since then has no title any more, so its source line goes. */
async function findTitles(businessId: string, chunkIds: string[]): Promise<Map<string, string>> {
  if (chunkIds.length === 0) return new Map();
  const { data, error } = await createSupabaseAdminClient()
    .from("chunks").select("id, documents (title)").eq("business_id", businessId).in("id", [...new Set(chunkIds)]);
  if (error) throw new Error(`Could not load sources: ${error.code}`);
  return new Map(data.map(({ id, documents }) => [id, documents.title]));
}

export function chatStore(
  businessId: string,
  conversationId: string,
): Pick<ChatDependencies, "saveMessage" | "escalate"> {
  const db = createSupabaseAdminClient();
  const ids = { business_id: businessId, conversation_id: conversationId };
  return {
    async saveMessage(role, content, sources) {
      const { error } = await db
        .from("messages")
        .insert({
          ...ids, role, content,
          source_chunk_ids: sources?.sourceChunkIds ?? [], used_calendar: sources?.usedCalendar ?? false,
        });
      if (error) throw new Error(`Could not save a message: ${error.code}`);
    },

    async escalate(reason, question) {
      const { data, error } = await db
        .from("escalations")
        .insert({ ...ids, reason, customer_question: question })
        .select("id")
        .single();
      if (error) throw new Error(`Could not save an escalation: ${error.code}`);

      const { error: statusError } = await db
        .from("conversations")
        .update({ status: "escalated" })
        .eq("business_id", businessId)
        .eq("id", conversationId);
      if (statusError) throw new Error(`Could not update the conversation: ${statusError.code}`);
      return data.id;
    },
  };
}

/** Saves contact details, but only on a chat that is waiting for a person. */
export async function saveContact(
  businessId: string,
  token: string,
  contact: { name: string; email: string },
): Promise<boolean> {
  const { data, error } = await createSupabaseAdminClient()
    .from("conversations")
    .update({ visitor_name: contact.name, visitor_email: contact.email, consent_to_contact: true })
    .eq("business_id", businessId)
    .eq("visitor_token", token)
    .eq("status", "escalated")
    .select("id");
  if (error) throw new Error(`Could not save contact details: ${error.code}`);
  return data.length === 1;
}
