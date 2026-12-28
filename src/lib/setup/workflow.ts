import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { generateOrganised } from "@/lib/ai/openai";
import type { Database, Tables } from "@/lib/supabase/database.types";
import { compareFacts, type Fact } from "./compare";
import { organiseFacts } from "./organise";
import { conflictQuestions, findConcern, gapQuestions, sourceQuestions, type Question } from "./questions";
import { readSource, understandSource } from "./read-sources";

type Db = SupabaseClient<Database>;
type Business = Pick<Tables<"businesses">, "id" | "name">;
export type SetupStep = "collect" | "reading" | "questions" | "check" | "done";

/** OpenAI and the website are asked for this many things at once. */
const AT_ONCE = 8;

/** Everything the owner added, so the page can tick them off one by one. */
export type Progress = { step: SetupStep; sources: { id: string; title: string; status: string; problem: string | null }[] };

export function check<T>({ data, error }: { data: T; error: unknown }): NonNullable<T> {
  if (error) throw error;
  return data as NonNullable<T>;
}

export async function setStep(db: Db, businessId: string, setup_step: SetupStep) {
  check(await db.from("businesses").update({ setup_step }).eq("id", businessId).select("id"));
}

/**
 * What the bot already uses is read too, so that old and new information are
 * compared. The facts replace those documents once the owner approves.
 */
export async function startReading(db: Db, businessId: string) {
  const [documents, included] = await Promise.all([
    db.from("documents").select("id, title, chunks (content)").eq("business_id", businessId)
      .in("source_type", ["upload", "qa"]).eq("approved", true).eq("status", "ready"),
    db.from("setup_sources").select("document_id").eq("business_id", businessId).not("document_id", "is", null),
  ]);
  const known = new Set(check(included).map(({ document_id }) => document_id));
  await addDocumentSources(db, businessId, check(documents).filter(({ id }) => !known.has(id)));
  await setStep(db, businessId, "reading");
}

type ReadDocument = { id: string; title: string; chunks: { content: string }[] };

/** Text that was read before does not need reading again, only understanding. */
export async function addDocumentSources(db: Db, businessId: string, documents: ReadDocument[]) {
  const rows = documents.map(({ id, title, chunks }) => {
    const content = chunks.map((chunk) => chunk.content).join("\n");
    return {
      business_id: businessId, kind: "document", document_id: id, status: "read", title, content,
      concern: findConcern(title, content, false, new Date().getFullYear()),
    };
  });
  if (rows.length > 0) check(await db.from("setup_sources").insert(rows).select("id"));
}

/**
 * Does the next bit of reading and reports how far it is. The page calls this
 * again until it is finished. Short steps fit in the server's time limit, and
 * an owner who closes the page can carry on where they stopped.
 */
export async function workOnNext(db: Db, business: Business): Promise<Progress> {
  const all = check(await db.from("setup_sources").select("*").eq("business_id", business.id).order("created_at"));
  const waiting = all.filter(({ status }) => status === "waiting").slice(0, AT_ONCE);
  const read = all.filter(({ status }) => status === "read").slice(0, AT_ONCE);

  if (waiting.length > 0) await Promise.all(waiting.map((source) => readSource(db, source)));
  else if (read.length > 0) await Promise.all(read.map((source) => understandSource(db, source)));
  else return { step: await organise(db, business), sources: [] };
  return { step: "reading", sources: await listSources(db, business.id) };
}

export async function listSources(db: Db, businessId: string) {
  return check(await db.from("setup_sources").select("id, kind, title, status, problem")
    .eq("business_id", businessId).order("created_at").order("id"));
}

/**
 * Works out what to ask the owner. Drafts and old files come first, and nothing
 * is compared until those are answered. Otherwise a fact that is the same in the
 * draft and in the real price list could be kept as "the draft's", and then
 * disappear when the owner leaves the draft out.
 */
async function organise(db: Db, business: Business): Promise<SetupStep> {
  const [facts, sources, asked] = await Promise.all([
    loadFacts(db, business.id),
    db.from("setup_sources").select("id, title, concern").eq("business_id", business.id).eq("status", "understood"),
    db.from("setup_questions").select("source_id").eq("business_id", business.id).eq("kind", "source"),
  ]);
  const used = new Set(facts.map(({ source_id }) => source_id));
  const wasAsked = new Set(check(asked).map(({ source_id }) => source_id));
  const doubtful = sourceQuestions(check(sources).filter(({ id }) => used.has(id) && !wasAsked.has(id)));
  const questions = doubtful.length > 0 ? doubtful : await compareAndAsk(db, business, facts);

  check(await db.from("setup_questions").delete().eq("business_id", business.id).eq("status", "open").select("id"));
  await addQuestions(db, business.id, questions, wasAsked.size);
  const step = questions.length > 0 ? "questions" : "check";
  await setStep(db, business.id, step);
  return step;
}

async function compareAndAsk(db: Db, business: Business, facts: Fact[]): Promise<Question[]> {
  const { matches, extra } = await organiseFacts(business.name, facts, generateOrganised);
  const { conflicts, repeats } = compareFacts(facts, matches);
  await dropFacts(db, business.id, repeats.map(({ id }) => id));
  // Only the first time. Adding one flyer later should not repeat every question.
  const isFirst = !facts.some(({ status }) => status === "approved");
  return [...conflictQuestions(conflicts), ...(isFirst ? gapQuestions(facts, extra) : [])];
}

export async function loadFacts(db: Db, businessId: string): Promise<Fact[]> {
  return check(
    await db.from("facts").select("id, topic, name, value, source_id, source_label, status")
      .eq("business_id", businessId).in("status", ["new", "approved"]).order("created_at").order("id").limit(1000),
  ) as Fact[];
}

export async function addQuestions(db: Db, businessId: string, questions: Question[], after: number) {
  if (questions.length === 0) return;
  check(await db.from("setup_questions").insert(
    questions.map((question, index) => ({ ...question, business_id: businessId, position: after + index + 1 })),
  ).select("id"));
}

/** New facts go. Approved ones stay in use until the owner approves the change. */
export async function dropFacts(db: Db, businessId: string, ids: string[]) {
  // In parts, because the ids travel in a web address, which has a maximum length.
  for (let start = 0; start < ids.length; start += 100) {
    const some = ids.slice(start, start + 100);
    check(await db.from("facts").delete().eq("business_id", businessId).eq("status", "new").in("id", some).select("id"));
    check(await db.from("facts").update({ status: "replaced" })
      .eq("business_id", businessId).eq("status", "approved").in("id", some).select("id"));
  }
}

/** Throws away an unfinished set-up. What the bot already uses is not touched. */
export async function startOver(db: Db, businessId: string) {
  const files = check(await db.from("setup_sources").select("storage_path").eq("business_id", businessId))
    .flatMap(({ storage_path }) => storage_path ?? []);
  check(await db.from("facts").delete().eq("business_id", businessId).eq("status", "new").select("id"));
  check(await db.from("facts").update({ status: "approved" }).eq("business_id", businessId).eq("status", "replaced").select("id"));
  await clearSources(db, businessId);
  if (files.length > 0) await db.storage.from("documents").remove(files);
  const { length } = check(await db.from("facts").select("id").eq("business_id", businessId).limit(1));
  await setStep(db, businessId, length > 0 ? "done" : "collect");
}

export async function clearSources(db: Db, businessId: string) {
  check(await db.from("setup_questions").delete().eq("business_id", businessId).select("id"));
  check(await db.from("setup_sources").delete().eq("business_id", businessId).select("id"));
}
