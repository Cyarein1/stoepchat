import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { addFacts, addHours } from "./answer-question";
import type { WeekHours } from "./hours";
import { refreshTopic } from "./publish";
import type { Topic } from "./topics";
import { check, dropFacts } from "./workflow";

type Db = SupabaseClient<Database>;

/**
 * "check": part of an unfinished set-up, so nothing changes for customers yet.
 * "live": the owner corrects what the bot already uses, so it changes at once.
 */
export type Where = "check" | "live";
type Change = { id?: string; topic: Topic; name: string; value: string };

/** An edited fact becomes "You told us": the old exact words no longer support it. */
export async function changeFact(db: Db, businessId: string, { id, topic, name, value }: Change, where: Where) {
  const old = id
    ? check(await db.from("facts").select("created_at").eq("business_id", businessId).eq("id", id).limit(1))[0]
    : undefined;
  // Added before the old one goes, so a failure can never lose information.
  await addFacts(db, businessId, [{ topic, name, value, status: where === "live" ? "approved" : "new", created_at: old?.created_at }]);
  if (id) await dropFacts(db, businessId, [id]);
  if (where === "live") await goLive(db, businessId, topic, id ? [id] : []);
}

export async function removeFact(db: Db, businessId: string, { id, topic }: { id: string; topic: Topic }, where: Where) {
  await dropFacts(db, businessId, [id]);
  if (where === "live") await goLive(db, businessId, topic, [id]);
}

export async function changeHours(db: Db, businessId: string, week: WeekHours, where: Where) {
  const old = check(await db.from("facts").select("id").eq("business_id", businessId).eq("topic", "hours")
    .in("status", where === "live" ? ["approved", "replaced"] : ["new", "approved"])).map(({ id }) => id);
  await addHours(db, businessId, week, where === "live" ? "approved" : "new");
  await dropFacts(db, businessId, old);
  if (where === "live") await goLive(db, businessId, "hours", old);
}

async function goLive(db: Db, businessId: string, topic: Topic, removed: string[]) {
  if (removed.length > 0) {
    check(await db.from("facts").delete().eq("business_id", businessId).eq("status", "replaced").in("id", removed).select("id"));
  }
  await refreshTopic(db, businessId, topic);
}
