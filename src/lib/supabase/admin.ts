import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdminEnv } from "@/lib/env/server";
import type { Database } from "./database.types";

/**
 * DANGER: bypasses Row Level Security. Only for work with no signed-in owner,
 * such as the public chat, and every query must filter by business_id itself.
 */
export function createSupabaseAdminClient() {
  const env = getSupabaseAdminEnv();
  return createClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
