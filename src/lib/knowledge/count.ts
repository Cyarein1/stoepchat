import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/** How many approved answers and documents the bot can use. */
export async function countItemsInUse(db: SupabaseClient<Database>, businessId: string): Promise<number> {
  const { count, error } = await db
    .from("documents")
    .select("id", { count: "exact", head: true })
    .eq("business_id", businessId)
    .eq("status", "ready")
    .eq("approved", true);
  if (error) throw new Error(`Could not count documents: ${error.code}`);
  return count ?? 0;
}
