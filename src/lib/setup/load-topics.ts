import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { Where } from "./edit-facts";
import { topics, type Topic } from "./topics";
import { check } from "./workflow";

export type ShownFact = {
  id: string; name: string; value: string; quote: string | null; source: string; isNew: boolean;
};
export type FactTopic = { id: Topic; title: string; facts: ShownFact[] };

/** The facts under their topics, either as the bot uses them or as they will be. */
export async function loadFactTopics(
  db: SupabaseClient<Database>,
  businessId: string,
  where: Where,
): Promise<FactTopic[]> {
  // While a set-up is unfinished, "replaced" facts are still what the bot uses.
  const statuses = where === "live" ? ["approved", "replaced"] : ["new", "approved"];
  const facts = check(await db.from("facts").select("id, topic, name, value, quote, source_label, status")
    .eq("business_id", businessId).in("status", statuses).order("created_at").order("id"));
  const isMixed = facts.some(({ status }) => status === "approved") && facts.some(({ status }) => status === "new");

  return topics.map(({ id, title }) => ({
    id,
    title,
    facts: facts.filter(({ topic }) => topic === id).map((fact) => ({
      id: fact.id, name: fact.name, value: fact.value, quote: fact.quote,
      source: fact.source_label, isNew: isMixed && fact.status === "new",
    })).toSorted((a, b) => Number(b.isNew) - Number(a.isNew)),
  }));
}
