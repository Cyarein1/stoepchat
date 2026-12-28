"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireBusiness } from "@/lib/auth/session";
import { workflowDependencies } from "@/lib/escalation/store";
import { rejectEscalation, sendOwnerReply, type ReplyResult } from "@/lib/escalation/workflow";
import { MAX_REPLY_LENGTH } from "@/lib/validation/reply";

const idSchema = z.uuid();
const replySchema = z.string().trim().min(1).max(MAX_REPLY_LENGTH);

const problems: Record<Exclude<ReplyResult, "sent">, string> = {
  not_found: "We couldn't find that question.",
  already_handled: "This question has already been handled.",
  no_contact: "There's nowhere to send a reply. The customer hasn't left an email address, or your WhatsApp number is no longer connected.",
  email_failed: "The email didn't send, so this question is still waiting. Please check the customer's email address, or try again later.",
  window_closed: "It's more than 24 hours since this customer wrote, so WhatsApp won't deliver a reply. You can phone them, or reply when they write again.",
  whatsapp_failed: "WhatsApp didn't take your message, so this question is still waiting. Please try again in a few minutes.",
};

/** Sends the owner's reply to the customer, whether approved as is or changed. */
export async function sendReply(id: string, text: string): Promise<{ error?: string }> {
  // This client is the owner's, so Row Level Security hides other businesses.
  const { db } = await requireBusiness();
  const reply = replySchema.safeParse(text);
  if (!reply.success) return { error: `Please write a reply of up to ${MAX_REPLY_LENGTH} characters.` };
  if (!idSchema.safeParse(id).success) return { error: problems.not_found };

  const result = await sendOwnerReply(workflowDependencies(db), id, reply.data);
  console.info("escalation_reply", { id, result });
  revalidatePath("/dashboard/questions", "layout");
  return result === "sent" ? {} : { error: problems[result] };
}

export async function rejectQuestion(id: string): Promise<{ error?: string }> {
  const { db } = await requireBusiness();
  if (!idSchema.safeParse(id).success) return { error: problems.not_found };

  const result = await rejectEscalation(workflowDependencies(db), id);
  console.info("escalation_reject", { id, result });
  revalidatePath("/dashboard/questions", "layout");
  return result === "rejected" ? {} : { error: problems[result] };
}
