import "server-only";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/** The random token in the email is the only key: no sign-in, no email address. */
export async function findOptOut(token: string) {
  if (!z.uuid().safeParse(token).success) return null;
  const { data, error } = await createSupabaseAdminClient()
    .from("review_requests")
    .select("business_id, customer_id, customers (opted_out, businesses (name))")
    .eq("opt_out_token", token)
    .maybeSingle();
  if (error) throw new Error(`Could not load opt-out: ${error.code}`);
  if (!data) return null;
  return {
    businessId: data.business_id,
    customerId: data.customer_id,
    businessName: data.customers.businesses.name,
    hasOptedOut: data.customers.opted_out,
  };
}

/** Stops all review emails from this business. Safe to repeat. */
export async function optOut(token: string): Promise<boolean> {
  const found = await findOptOut(token);
  if (!found) return false;
  const { error } = await createSupabaseAdminClient()
    .from("customers")
    .update({ opted_out: true })
    .eq("business_id", found.businessId)
    .eq("id", found.customerId);
  if (error) throw new Error(`Could not opt out: ${error.code}`);
  console.info("review_opt_out", { businessId: found.businessId });
  return true;
}
