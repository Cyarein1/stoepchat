import "server-only";
import { after } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { IncomingMessage, WebhookEvents } from "./payload";
import type { Chat } from "./respond";
import { warnOwner } from "./warn-owner";

// Customers have no account, so this file uses the admin client, which skips
// Row Level Security. Every query therefore filters by business_id itself.

export type Waiting = { businessId: string; userId: string };

/** Whose number is it? Unknown numbers are left out. */
async function findBusinesses(phoneNumberIds: string[]): Promise<Map<string, string>> {
  const { data, error } = await createSupabaseAdminClient()
    .from("whatsapp_accounts").select("business_id, phone_number_id").in("phone_number_id", [...new Set(phoneNumberIds)]);
  if (error) throw new Error(`Could not find the WhatsApp number: ${error.code}`);
  return new Map(data.map((row) => [row.phone_number_id, row.business_id]));
}

/** Puts messages in the inbox. Returns the customers who are now waiting for a reply. */
export async function saveEvents({ messages, failures, newIds }: WebhookEvents): Promise<Waiting[]> {
  const businesses = await findBusinesses([...messages, ...failures, ...newIds].map((event) => event.phoneNumberId));
  const db = createSupabaseAdminClient();

  for (const { phoneNumberId, from, to } of newIds) {
    const businessId = businesses.get(phoneNumberId);
    if (!businessId) continue;
    const { error } = await db.from("conversations").update({ whatsapp_user_id: to, whatsapp_phone: null })
      .eq("business_id", businessId).eq("whatsapp_user_id", from);
    // 23505: they already have a chat under the new id, so the old one stays as it is.
    if (error && error.code !== "23505") throw new Error(`Could not change a customer's id: ${error.code}`);
  }
  for (const { phoneNumberId, messageId, code } of failures) {
    const businessId = businesses.get(phoneNumberId);
    if (businessId) await noteFailure(businessId, messageId, code);
  }

  const rows = messages.flatMap((message) => {
    const businessId = businesses.get(message.phoneNumberId);
    if (!businessId) console.warn("whatsapp_unknown_number");
    return businessId ? [toRow(businessId, message)] : [];
  });
  if (rows.length === 0) return [];
  // Meta can send the same message again. The first copy counts.
  const { data, error } = await db.from("whatsapp_inbox")
    .upsert(rows, { onConflict: "id", ignoreDuplicates: true }).select("business_id, user_id");
  if (error) throw new Error(`Could not save WhatsApp messages: ${error.code}`);
  return unique(data);
}

const toRow = (businessId: string, message: IncomingMessage) => ({
  id: message.id, business_id: businessId, user_id: message.userId, phone: message.phone, name: message.name,
  is_text: message.isText, body: message.body, sent_at: message.sentAt,
});

const unique = (rows: { business_id: string; user_id: string }[]): Waiting[] =>
  [...new Map(rows.map((row) => [`${row.business_id} ${row.user_id}`, { businessId: row.business_id, userId: row.user_id }])).values()];

/** Clearing owner_notified_at makes the scheduled job email the owner again. */
const BACK_IN_QUEUE = { status: "pending", owner_notified_at: null };

/** An owner's reply that never arrived goes back in their queue. */
async function noteFailure(businessId: string, messageId: string, code: number | null) {
  const db = createSupabaseAdminClient();
  const { data, error } = await db.from("messages").update({ is_undelivered: true })
    .eq("business_id", businessId).eq("whatsapp_id", messageId).eq("is_undelivered", false)
    .select("role, content, conversation_id").maybeSingle();
  if (error) throw new Error(`Could not note an undelivered message: ${error.code}`);
  if (!data) return;
  console.warn("whatsapp_undelivered", { role: data.role, code });
  // After we told Meta "got it", so that it does not have to wait for an email.
  after(() => warnOwner(businessId, { conversationId: data.conversation_id, code }));
  if (data.role !== "owner") return;

  const { error: reopenError } = await db.from("escalations")
    .update({ ...BACK_IN_QUEUE, final_reply: null, resolved_at: null, waiting_since: new Date().toISOString() })
    .eq("business_id", businessId).eq("conversation_id", data.conversation_id)
    .in("status", ["approved", "edited"]).eq("final_reply", data.content);
  if (reopenError) throw new Error(`Could not reopen a question: ${reopenError.code}`);
  await db.from("conversations").update({ status: "escalated" }).eq("business_id", businessId).eq("id", data.conversation_id);
}

/** The customer wrote again, so the owner can reply for another 24 hours. */
export async function reopenQuestions(businessId: string, conversationId: string) {
  const { error } = await createSupabaseAdminClient().from("escalations")
    .update({ ...BACK_IN_QUEUE, waiting_since: new Date().toISOString() })
    .eq("business_id", businessId).eq("conversation_id", conversationId).eq("status", "expired");
  if (error) throw new Error(`Could not reopen questions: ${error.code}`);
}

/** Customers whose messages were left behind, for example when a server stopped. */
export async function findLeftBehind(now = Date.now()): Promise<Waiting[]> {
  const { data, error } = await createSupabaseAdminClient()
    .from("whatsapp_inbox").select("business_id, user_id")
    .is("processed_at", null).lt("attempts", 5)
    .lt("received_at", new Date(now - 2 * 60_000).toISOString())
    .order("received_at").limit(100);
  if (error) throw new Error(`Could not read the WhatsApp inbox: ${error.code}`);
  return unique(data).slice(0, 10);
}

export async function claimMessages({ businessId, userId }: Waiting) {
  const { data, error } = await createSupabaseAdminClient()
    .rpc("claim_whatsapp_messages", { target_business_id: businessId, target_user_id: userId });
  if (error) throw new Error(`Could not claim WhatsApp messages: ${error.code}`);
  return data.toSorted((a, b) => a.sent_at.localeCompare(b.sent_at));
}

/** Done: only the id stays, so that a repeat is recognised. */
export async function finishMessages(ids: string[]) {
  const { error } = await createSupabaseAdminClient().from("whatsapp_inbox")
    .update({ processed_at: new Date().toISOString(), body: null, name: null, phone: null }).in("id", ids);
  if (error) throw new Error(`Could not finish WhatsApp messages: ${error.code}`);
}

/** Not done: the scheduled job may try again. */
export async function releaseMessages(ids: string[]) {
  await createSupabaseAdminClient().from("whatsapp_inbox").update({ claimed_at: null }).in("id", ids);
}

export async function findWhatsAppBusiness(businessId: string) {
  const { data, error } = await createSupabaseAdminClient().from("businesses")
    .select("id, name, phone, bot_greeting, is_live, whatsapp_accounts (phone_number_id)").eq("id", businessId).single();
  if (error) throw new Error(`Could not load the business: ${error.code}`);
  const { whatsapp_accounts, ...business } = data;
  return { ...business, phoneNumberId: whatsapp_accounts?.phone_number_id ?? null };
}

type Customer = { userId: string; phone: string | null; name: string | null; sentAt: string };

/** One chat per customer: finds theirs, or starts it. */
export async function openWhatsAppChat(
  businessId: string, { userId, phone, name, sentAt }: Customer,
): Promise<Pick<Chat, "isNew" | "state"> & { id: string }> {
  const db = createSupabaseAdminClient();
  // Meta leaves the number out after a quiet month. What we had stays valid.
  const details = { ...(phone ? { whatsapp_phone: phone } : {}), ...(name ? { whatsapp_name: name } : {}) };
  const { data, error } = await db.from("conversations")
    .upsert(
      { business_id: businessId, channel: "whatsapp", whatsapp_user_id: userId, last_customer_message_at: sentAt, ...details },
      { onConflict: "business_id,whatsapp_user_id", ignoreDuplicates: true },
    ).select("id").maybeSingle();
  if (error) throw new Error(`Could not start a WhatsApp chat: ${error.code}`);
  if (data) return { id: data.id, isNew: true, state: "open" };

  const { data: chat, error: updateError } = await db.from("conversations")
    .update({ whatsapp_user_id: userId, ...details }).eq("business_id", businessId).eq("whatsapp_user_id", userId)
    .select("id, status").single();
  if (updateError) throw new Error(`Could not open a WhatsApp chat: ${updateError.code}`);
  if (chat.status !== "escalated") return { id: chat.id, isNew: false, state: "open" };

  const { count, error: countError } = await db.from("escalations").select("id", { count: "exact", head: true })
    .eq("business_id", businessId).eq("conversation_id", chat.id).eq("status", "expired");
  if (countError) throw new Error(`Could not check waiting questions: ${countError.code}`);
  return { id: chat.id, isNew: false, state: count ? "late" : "waiting" };
}
