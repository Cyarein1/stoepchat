"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { logError } from "@/lib/alerts/log-error";
import { requireBusiness } from "@/lib/auth/session";

/** Deletes a chat with its questions and contact details, for example on request. */
export async function deleteConversation(id: string): Promise<{ error?: string }> {
  const { db, business } = await requireBusiness();
  const { error } = await db
    .from("conversations")
    .delete()
    .eq("id", z.uuid().parse(id))
    .eq("business_id", business.id);
  if (error) {
    logError("delete_conversation_failed", error.code);
    return { error: "We couldn't delete that. Please try again." };
  }
  redirect("/dashboard/conversations");
}
