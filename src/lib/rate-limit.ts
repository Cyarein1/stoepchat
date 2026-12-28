import "server-only";
import { createHmac } from "node:crypto";
import { getSupabaseAdminEnv } from "@/lib/env/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const limits = {
  /** Stops one person or script from flooding the chat. */
  visitor: { max: 15, seconds: 60 },
  /** Loading a chat again, and looking for the team's reply. Costs no OpenAI credit. */
  chatRefresh: { max: 60, seconds: 60 },
  /** Caps what a business's chat can cost, however many visitors attack it. */
  business: { max: 300, seconds: 3600 },
  /** One WhatsApp customer. Stops two machines from answering each other all day. */
  whatsappCustomer: { max: 40, seconds: 60 * 60 },
  /** Stops someone typing a stranger's address again and again to flood them. */
  contactEmail: { max: 5, seconds: 86_400 },
  /** Keeps the owner's inbox usable. Questions still appear in their queue. */
  ownerEmail: { max: 20, seconds: 3600 },
  /** One warning per kind of problem. When every reply fails, one email is enough. */
  whatsappWarning: { max: 1, seconds: 6 * 3600 },
  /** One email to whoever runs the app per kind of error, and a cap for a very bad day. */
  operatorAlert: { max: 1, seconds: 6 * 3600 },
  operatorAlertsADay: { max: 20, seconds: 86_400 },
  /** Stops an account made for spam from sending review emails in bulk. */
  reviewBusiness: { max: 100, seconds: 86_400 },
  /** Across all businesses, so nobody is flooded by several at once. */
  reviewAddress: { max: 3, seconds: 86_400 },
  /** Stops an account from using our server to visit websites in bulk. */
  setupWebsite: { max: 10, seconds: 3600 },
  /** Caps what one business's set-up can cost. Counts sources read. */
  setupSource: { max: 80, seconds: 86_400 },
};

/** Counts one use. Returns false when the limit is reached. */
export async function isWithinLimit(name: keyof typeof limits, id: string): Promise<boolean> {
  const { max, seconds } = limits[name];
  const { data, error } = await createSupabaseAdminClient().rpc("hit_rate_limit", {
    limit_key: `${name}:${id}`,
    max_hits: max,
    window_seconds: seconds,
  });
  if (error) throw new Error(`Rate limit check failed: ${error.code}`);
  return data;
}

/** Starts the count again, for something that was counted but did not happen. */
export async function forgetLimit(name: keyof typeof limits, id: string): Promise<void> {
  const { error } = await createSupabaseAdminClient().from("rate_limits").delete().eq("key", `${name}:${id}`);
  if (error) throw new Error(`Could not reset a limit: ${error.code}`);
}

/**
 * Identifies a visitor by a keyed hash of their IP address, so the address
 * itself is never stored. Vercel sets this header and visitors cannot fake it.
 */
export function visitorKey(request: Request, businessId: string): string {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  return keyedHash(`${businessId}:${ip}`);
}

export const emailKey = (email: string) => keyedHash(`email:${email}`);

function keyedHash(value: string): string {
  return createHmac("sha256", getSupabaseAdminEnv().SUPABASE_SERVICE_ROLE_KEY)
    .update(value)
    .digest("hex");
}
