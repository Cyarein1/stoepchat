import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { logError } from "@/lib/alerts/log-error";
import type { ChatTurn } from "@/lib/language/follow-up";
import type { Database } from "@/lib/supabase/database.types";
import { turnsBefore } from "./turns";

/** After a longer break, "how much is it?" is more likely about something new. */
const REMEMBER_FOR = 2 * 60 * 60_000;
/** The database and this server do not have exactly the same time. */
const CLOCKS_DIFFER = 5_000;

/** The last few messages of a chat, from before the customer asked `question`. */
export async function loadEarlier(
  db: SupabaseClient<Database>,
  { businessId, conversationId, question, askedAt = new Date() }: {
    businessId: string; conversationId: string; question: string; askedAt?: Date;
  },
): Promise<ChatTurn[]> {
  const { data, error } = await db
    .from("messages")
    .select("role, content")
    .eq("business_id", businessId)
    .eq("conversation_id", conversationId)
    .eq("is_undelivered", false) // The customer never saw those.
    .lte("created_at", new Date(askedAt.getTime() + CLOCKS_DIFFER).toISOString())
    .gt("created_at", new Date(askedAt.getTime() - REMEMBER_FOR).toISOString())
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) {
    // The bot can answer without it, as it does for a first message.
    logError("load_earlier_failed", { business: businessId, code: error.code });
    return [];
  }
  return turnsBefore(question, data.reverse());
}
