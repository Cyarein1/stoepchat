import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { OwnerError } from "@/lib/knowledge/owner-error";
import type { Database, Tables } from "@/lib/supabase/database.types";
import { days, formatDay, time, type WeekHours } from "./hours";
import { canAllBeRight, type Question } from "./questions";
import { findTopic, type Topic } from "./topics";
import { addQuestions, check, dropFacts, loadFacts, setStep } from "./workflow";

type Db = SupabaseClient<Database>;

const dayHours = z.object({ opens: time, closes: time })
  .refine(({ opens, closes }) => opens !== closes, "Please check the times.").nullable();
export const weekSchema = z.partialRecord(z.enum(days), dayHours);

export const answerSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("option"), index: z.number().int().min(0) }),
  z.object({ type: z.literal("own"), value: z.string().trim().min(1).max(1000) }),
  z.object({ type: z.literal("hours"), hours: dayHours }),
  z.object({ type: z.literal("week"), week: weekSchema }),
  z.object({ type: z.enum(["all", "none", "split", "yes", "no", "skip"]) }),
]);
export type Answer = z.infer<typeof answerSchema>;

const YOU = "You told us";

export async function answerSetupQuestion(db: Db, businessId: string, questionId: string, answer: Answer) {
  const row = check(await db.from("setup_questions").select("*").eq("business_id", businessId)
    .eq("id", questionId).eq("status", "open").limit(1))[0];
  if (!row) return; // Answered already, for example by a double tap.

  await apply(db, businessId, row as unknown as Row, answer);
  check(await db.from("setup_questions").update({ status: answer.type === "skip" ? "skipped" : "answered" })
    .eq("id", row.id).eq("business_id", businessId).select("id"));

  const left = check(await db.from("setup_questions").select("id").eq("business_id", businessId).eq("status", "open").limit(1));
  // Once drafts and old files are settled, everything that is left gets compared.
  if (left.length === 0) await setStep(db, businessId, row.kind === "source" ? "reading" : "check");
}

type Row = Question & Pick<Tables<"setup_questions">, "id" | "position">;

async function apply(db: Db, businessId: string, question: Row, answer: Answer): Promise<void> {
  if (question.kind === "source") {
    if (answer.type === "no" && question.source_id) {
      check(await db.from("facts").delete().eq("business_id", businessId)
        .eq("source_id", question.source_id).eq("status", "new").select("id"));
    }
    return;
  }
  if (question.kind === "gap") {
    if (answer.type === "week") return addHours(db, businessId, answer.week);
    if (answer.type !== "own") return;
    const topic = question.topic ?? "other";
    const { ask, answerName } = findTopic(topic) ?? {};
    const name = question.question === ask && answerName ? answerName : question.question;
    return addFacts(db, businessId, [{ topic, name, value: answer.value }]);
  }

  const facts = await loadFacts(db, businessId);
  const about = facts.filter(({ id }) => question.options.some(({ factIds }) => factIds.includes(id)));
  const dropAll = () => dropFacts(db, businessId, about.map(({ id }) => id));
  const names = [...new Set(about.map(({ name }) => name))];
  const topic = question.topic ?? "other";

  switch (answer.type) {
    case "all":
      if (!canAllBeRight(question)) throw new OwnerError("Please choose one of these.");
      return; // Every fact stays.
    case "option": return dropFacts(db, businessId, losers(question, answer.index, facts));
    case "none": return dropAll();
    case "split": return addQuestions(db, businessId, question.parts, question.position);
    case "own":
      await addFacts(db, businessId, [{ topic, name: names[0] ?? question.question, value: answer.value }]);
      return dropAll();
    case "hours":
      await addHours(db, businessId, Object.fromEntries(names.map((name) => [name, answer.hours])));
      return dropAll();
  }
}

/** Every fact behind the options that lost, plus repeats on the side that won. */
function losers(question: Question, index: number, facts: { id: string; name: string }[]): string[] {
  const chosen = question.options[index];
  if (!chosen) return [];
  if (question.parts.length > 0) {
    // "This price list is right" answers each of the smaller questions.
    return question.parts.flatMap((part) =>
      losers(part, part.options.findIndex(({ detail }) => detail === chosen.label), facts));
  }
  const lost = question.options.filter((option) => option !== chosen).flatMap(({ factIds }) => factIds);
  const won = facts.filter(({ id }) => chosen.factIds.includes(id));
  const firstOf = (fact: { id: string; name: string }) =>
    question.topic === "hours" ? won.find(({ name }) => name === fact.name) : won[0];
  return [...lost, ...won.filter((fact) => firstOf(fact) !== fact).map(({ id }) => id)];
}

type NewFact = {
  topic: Topic; name: string; value: string; status?: "new" | "approved";
  /** Keeps an edited fact in its place in the list. */
  created_at?: string;
};

export async function addFacts(db: Db, businessId: string, facts: NewFact[]) {
  if (facts.length === 0) return;
  check(await db.from("facts").insert(
    facts.map((fact) => ({ ...fact, name: fact.name.slice(0, 200), business_id: businessId, source_label: YOU })),
  ).select("id"));
}

export const addHours = (db: Db, businessId: string, week: WeekHours, status: "new" | "approved" = "new") =>
  addFacts(db, businessId, days.flatMap((day) => {
    const hours = week[day];
    return hours === undefined ? [] : { topic: "hours" as const, name: day, value: formatDay(hours), status };
  }));
