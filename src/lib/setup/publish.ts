import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { embedTexts } from "@/lib/ai/openai";
import { saveChunks } from "@/lib/knowledge/documents";
import type { Database, Tables } from "@/lib/supabase/database.types";
import { summariseDays } from "./hours";
import { phoneIn } from "./numbers";
import { topicIds, topicTitle, type Topic } from "./topics";
import { check, clearSources, setStep } from "./workflow";

type Db = SupabaseClient<Database>;
/**
 * Facts are searched in small groups. One long text about twenty subjects is not
 * close in meaning to a question about any one of them.
 */
const GROUP_CHARS = 400;

type LiveFact = { topic: string; name: string; value: string };

/** The owner said "this is right": from now on the bot answers from these facts. */
export async function publishFacts(db: Db, business: Tables<"businesses">) {
  // A document we failed to read stays in use as it was.
  const included = check(await db.from("setup_sources").select("document_id")
    .eq("business_id", business.id).eq("status", "understood").not("document_id", "is", null))
    .flatMap(({ document_id }) => document_id ?? []);

  // Written first. If something fails halfway, the bot knows too much of the
  // approved truth rather than too little, and pressing the button again finishes it.
  const facts = check(await db.from("facts").select("topic, name, value")
    .eq("business_id", business.id).in("status", ["new", "approved"]).order("created_at").order("id"));
  await writeTopics(db, business.id, topicIds, facts);

  check(await db.from("facts").delete().eq("business_id", business.id).eq("status", "replaced").select("id"));
  check(await db.from("facts").update({ status: "approved" }).eq("business_id", business.id).eq("status", "new").select("id"));
  if (included.length > 0) {
    check(await db.from("documents").update({ approved: false, is_set_aside: true }).eq("business_id", business.id).in("id", included).select("id"));
  }
  await fillBusinessDetails(db, business, facts);
  await clearSources(db, business.id);
  await setStep(db, business.id, "done");
}

/** After the owner changes an approved fact, only its topic is written again. */
export async function refreshTopic(db: Db, businessId: string, topic: Topic) {
  // "replaced" facts are still in use until an unfinished set-up is approved.
  const facts = check(await db.from("facts").select("topic, name, value").eq("business_id", businessId)
    .eq("topic", topic).in("status", ["approved", "replaced"]).order("created_at").order("id"));
  await writeTopics(db, businessId, [topic], facts);
  if (topic === "hours") {
    check(await db.from("businesses").update({ hours: describeWeek(facts) || null }).eq("id", businessId).select("id"));
  }
}

const describeWeek = (facts: LiveFact[]) =>
  summariseDays(facts.filter(({ topic }) => topic === "hours"))
    .map(({ days, value }) => `${days} ${value}`).join(", ").slice(0, 300);

/** One document per topic, so an answer's source reads "Prices" or "Opening hours". */
async function writeTopics(db: Db, businessId: string, wanted: readonly Topic[], facts: LiveFact[]) {
  const texts = wanted.map((topic) => ({ topic, chunks: topicChunks(topic, facts) }));
  const filled = texts.filter(({ chunks }) => chunks.length > 0);
  // All embeddings first: if OpenAI is down, nothing has changed yet.
  const vectors = await embedTexts(filled.flatMap(({ chunks }) => chunks));

  for (const { topic, chunks } of filled) {
    const embeddings = vectors.splice(0, chunks.length);
    const document = check(await db.from("documents").upsert(
      { business_id: businessId, topic, source_type: "facts", title: topicTitle(topic), status: "ready", approved: true },
      { onConflict: "business_id,topic" },
    ).select("id, business_id").single());
    await saveChunks(db, document, chunks, embeddings);
  }
  const empty = texts.filter(({ chunks }) => chunks.length === 0).map(({ topic }) => topic);
  if (empty.length > 0) {
    check(await db.from("documents").delete().eq("business_id", businessId).in("topic", empty).select("id"));
  }
}

export function topicChunks(topic: Topic, facts: LiveFact[]): string[] {
  const groups: string[] = [];
  let group = "";
  const own = facts.filter((fact) => fact.topic === topic);
  // "Monday to Friday: 08:00 to 17:00" is already grouped, so the model has nothing to work out.
  const lines = topic === "hours" ? summariseDays(own).map(({ days, value }) => ({ name: days, value })) : own;
  for (const { name, value } of lines) {
    const line = `${name}: ${value}`;
    if (group && group.length + line.length > GROUP_CHARS) {
      groups.push(group);
      group = "";
    }
    group += `\n${line}`;
  }
  return (group ? [...groups, group] : groups).map((text) => topicTitle(topic) + text);
}

/** Emails show the hours and phone number, so they should match the facts. */
async function fillBusinessDetails(db: Db, business: Tables<"businesses">, facts: LiveFact[]) {
  // A number called "Phone" first, then for example a WhatsApp number.
  const contact = facts.filter(({ topic }) => topic === "contact")
    .toSorted((a, b) => Number(/phone/i.test(b.name)) - Number(/phone/i.test(a.name))).map(({ value }) => value);
  const phone = contact.map(phoneIn).find((number) => number !== null);
  const email = contact.flatMap((value) => /[^\s@:;,<>()]+@[^\s@:;,<>()]+\.[a-z]{2,}/i.exec(value)?.[0] ?? [])[0];
  const about = facts.find(({ topic }) => topic === "about")?.value ?? facts.find(({ topic }) => topic === "services")?.value;

  check(await db.from("businesses").update({
    hours: describeWeek(facts) || business.hours,
    phone: business.phone ?? phone ?? null,
    email: business.email ?? email ?? null,
    description: business.description ?? about?.slice(0, 500) ?? null,
  }).eq("id", business.id).select("id"));
}
