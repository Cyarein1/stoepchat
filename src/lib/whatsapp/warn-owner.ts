import "server-only";
import { logError } from "@/lib/alerts/log-error";
import { sendEmail } from "@/lib/email/send";
import { getAppEnv } from "@/lib/env/server";
import { forgetLimit, isWithinLimit } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { warnAboutUndelivered, type Undelivered } from "./warning";

/** Never throws: a warning that fails must not stop the chat it is about. */
export async function warnOwner(businessId: string, undelivered: Undelivered): Promise<void> {
  try {
    const result = await warnAboutUndelivered({
      claim: (problem) => isWithinLimit("whatsappWarning", `${businessId}:${problem}`),
      release: (problem) => forgetLimit("whatsappWarning", `${businessId}:${problem}`),
      findOwnerEmail: () => findOwnerEmail(businessId),
      sendEmail,
      appUrl: getAppEnv().APP_URL,
    }, undelivered);
    console.warn("whatsapp_owner_warned", { business: businessId, code: undelivered.code, ownerEmail: result });
  } catch (error) {
    logError("whatsapp_warning_failed", { business: businessId, message: (error as Error).message });
  }
}

/** Where their questions go, or else the address they sign in with. */
async function findOwnerEmail(businessId: string): Promise<string | null> {
  const db = createSupabaseAdminClient();
  const { data, error } = await db.from("businesses").select("owner_id, escalation_email").eq("id", businessId).single();
  if (error) throw new Error(`Could not find the owner: ${error.code}`);
  if (data.escalation_email) return data.escalation_email;
  return (await db.auth.admin.getUserById(data.owner_id)).data.user?.email ?? null;
}
