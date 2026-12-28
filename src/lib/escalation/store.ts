import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { logError } from "@/lib/alerts/log-error";
import { sendEmail } from "@/lib/email/send";
import { getAppEnv } from "@/lib/env/server";
import { isWithinLimit } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import { sendWhatsApp } from "@/lib/whatsapp/send";
import type { Customer, Escalation, NotifyDependencies, WorkflowDependencies } from "./workflow";

type Db = SupabaseClient<Database>;

/**
 * Works with either client: the owner's, where Row Level Security hides other
 * businesses' rows, or the admin one, used by the chat and the scheduled job.
 */
export function workflowDependencies(db: Db): WorkflowDependencies {
  return {
    sendEmail,
    sendWhatsApp,
    store: {
      load: (id) => loadEscalation(db, id),

      async changeStatus(id, from, change) {
        const { data, error } = await db
          .from("escalations")
          .update(change)
          .eq("id", id)
          .eq("status", from)
          .select("id");
        if (error) throw new Error(`Could not change escalation status: ${error.code}`);
        return data.length === 1;
      },

      async addOwnerMessage(escalation, reply, whatsappId) {
        const { error } = await db.from("messages").insert({
          business_id: escalation.business.id,
          conversation_id: escalation.conversationId,
          role: "owner",
          content: reply,
          whatsapp_id: whatsappId,
        });
        // The customer already has the reply, so do not report this as a failure.
        if (error) logError("save_owner_message_failed", { id: escalation.id, code: error.code });
      },

      async closeConversationIfDone(escalation) {
        const { count } = await db
          .from("escalations")
          .select("id", { count: "exact", head: true })
          .eq("conversation_id", escalation.conversationId)
          .in("status", ["pending", "expired"]);
        if (count !== 0) return;
        await db.from("conversations").update({ status: "closed" }).eq("id", escalation.conversationId);
      },

      async hasOtherExpired(escalation) {
        const { count, error } = await db
          .from("escalations")
          .select("id", { count: "exact", head: true })
          .eq("conversation_id", escalation.conversationId)
          .eq("status", "expired")
          .neq("id", escalation.id);
        if (error) throw new Error(`Could not check expired questions: ${error.code}`);
        return Boolean(count);
      },
    },
  };
}

export async function loadEscalation(db: Db, id: string): Promise<Escalation | null> {
  const { data, error } = await db
    .from("escalations")
    .select(
      `id, conversation_id, status, reason, customer_question, question_english, suggested_reply, suggested_reply_english, created_at, waiting_since,
       conversations (channel, visitor_name, visitor_email, consent_to_contact,
         whatsapp_user_id, whatsapp_phone, last_customer_message_at,
         businesses (id, owner_id, name, phone, hours, email, escalation_email,
           whatsapp_accounts (phone_number_id)))`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Could not load escalation: ${error.code}`);
  if (!data) return null;

  const { conversations: chat } = data;
  const { businesses } = chat;
  return {
    id: data.id,
    conversationId: data.conversation_id,
    status: data.status as Escalation["status"],
    reason: data.reason,
    question: data.customer_question,
    questionEnglish: data.question_english,
    suggestedReply: data.suggested_reply,
    suggestedReplyEnglish: data.suggested_reply_english,
    createdAt: data.created_at,
    waitingSince: data.waiting_since,
    customer: chat.channel === "whatsapp" ? await whatsAppCustomer() : websiteCustomer(),
    business: {
      id: businesses.id,
      ownerId: businesses.owner_id,
      name: businesses.name,
      phone: businesses.phone,
      hours: businesses.hours,
      email: businesses.email,
      escalationEmail: businesses.escalation_email,
    },
  };

  function websiteCustomer(): Customer | null {
    const { consent_to_contact, visitor_name, visitor_email } = chat;
    if (!consent_to_contact || !visitor_name || !visitor_email) return null;
    return { channel: "email", name: visitor_name, email: visitor_email };
  }

  async function whatsAppCustomer(): Promise<Customer | null> {
    const phoneNumberId = businesses.whatsapp_accounts?.phone_number_id;
    if (!phoneNumberId || !chat.whatsapp_user_id || !data) return null;
    // The question is the last thing they wrote before it reached the queue.
    const { data: question } = await db
      .from("messages")
      .select("whatsapp_id")
      .eq("conversation_id", data.conversation_id)
      .eq("role", "customer")
      .lte("created_at", data.created_at)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return {
      channel: "whatsapp",
      to: { phoneNumberId, userId: chat.whatsapp_user_id, phone: chat.whatsapp_phone },
      questionId: question?.whatsapp_id ?? null,
      lastMessageAt: chat.last_customer_message_at,
    };
  }
}

/** Needs the admin client: it looks up the owner's sign-in email. */
export function notifyDependencies(): NotifyDependencies {
  const db = createSupabaseAdminClient();
  return {
    sendEmail,
    appUrl: getAppEnv().APP_URL,

    async claimNotification(id) {
      const { data, error } = await db
        .from("escalations")
        .update({ owner_notified_at: new Date().toISOString() })
        .eq("id", id)
        .is("owner_notified_at", null)
        .select("id");
      if (error) throw new Error(`Could not claim notification: ${error.code}`);
      return data.length === 1;
    },

    async releaseNotification(id) {
      await db.from("escalations").update({ owner_notified_at: null }).eq("id", id);
    },

    async isWorthAnEmail(escalation) {
      const { count } = await db
        .from("escalations")
        .select("id", { count: "exact", head: true })
        .eq("conversation_id", escalation.conversationId)
        .eq("status", "pending")
        .not("owner_notified_at", "is", null)
        .neq("id", escalation.id);
      return !count && (await isWithinLimit("ownerEmail", escalation.business.id));
    },

    async ownerSignInEmail(ownerId) {
      const { data } = await db.auth.admin.getUserById(ownerId);
      return data.user?.email ?? null;
    },
  };
}
