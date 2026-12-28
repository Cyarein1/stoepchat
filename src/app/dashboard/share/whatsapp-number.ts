import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/** The connected number as customers see it, or null. */
export async function findWhatsAppNumber(db: SupabaseClient<Database>, businessId: string): Promise<string | null> {
  const { data, error } = await db.from("whatsapp_accounts").select("display_number").eq("business_id", businessId).maybeSingle();
  if (error) throw new Error(`Could not load the WhatsApp number: ${error.code}`);
  return data?.display_number ?? null;
}
