import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { loadEscalation, notifyDependencies, workflowDependencies } from "./store";
import { expireEscalation, expiresAfter, notifyOwner } from "./workflow";

const MINUTE = 60_000;
const BATCH = 50; // Whatever is left over is picked up 15 minutes later.

/** Expires unanswered questions and sends any owner email that was missed. */
export async function runEscalationJob(now = Date.now()) {
  const db = createSupabaseAdminClient();
  const results: Record<string, number> = {};
  const count = (name: string) => (results[name] = (results[name] ?? 0) + 1);

  for (const { id, waiting_since, conversations } of await findPending(new Date(now - expiresAfter("whatsapp")), false)) {
    if (now - Date.parse(waiting_since) < expiresAfter(conversations.channel)) continue;
    count(`expiry_${await expireEscalation(workflowDependencies(db), id, now)}`);
  }
  // Five minutes' grace, so this does not race the normal email.
  for (const { id } of await findPending(new Date(now - 5 * MINUTE), true)) {
    const escalation = await loadEscalation(db, id);
    if (escalation) count(`owner_email_${await notifyOwner(notifyDependencies(), escalation)}`);
  }
  return results;

  async function findPending(waitingSince: Date, onlyUnnotified: boolean) {
    let query = db
      .from("escalations")
      .select("id, waiting_since, conversations (channel)")
      .eq("status", "pending")
      .lt("waiting_since", waitingSince.toISOString())
      .order("waiting_since")
      .limit(BATCH);
    if (onlyUnnotified) query = query.is("owner_notified_at", null);
    const { data, error } = await query;
    if (error) throw new Error(`Could not list escalations: ${error.code}`);
    return data;
  }
}
