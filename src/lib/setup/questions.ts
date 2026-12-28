import type { Conflict, Fact } from "./compare";
import { nameDays } from "./hours";
import { topics, type Topic } from "./topics";

/** One answer the owner can tap. The facts behind the other options are dropped. */
export type Option = { label: string; detail: string; factIds: string[] };

export type Question = {
  kind: "source" | "conflict" | "gap";
  topic: Topic | null;
  question: string;
  hint: string | null;
  options: Option[];
  /** When one question covers many conflicts: the same conflicts, one by one. */
  parts: Question[];
  source_id: string | null;
};

/**
 * Two rules, or two phone numbers, can both be true. Two prices for one thing, or
 * two closing times for one day, can't: the bot would tell customers either one.
 */
export const canAllBeRight = ({ kind, topic }: Pick<Question, "kind" | "topic">) =>
  kind === "conflict" && topic !== "prices" && topic !== "hours";

type Source = { id: string; title: string; concern: string | null };

/** This many different prices between the same two sources become one question. */
const MANY = 3;
/** Set-up must stay short. Missed gaps come back later as customer questions. */
export const MAX_EXTRA_QUESTIONS = 3;

/** Drafts and old documents first: leaving one out can settle many conflicts. */
export function sourceQuestions(sources: Source[]): Question[] {
  return sources.flatMap(({ id, title, concern }) => {
    if (!concern) return [];
    const isDraft = concern === "draft";
    return {
      kind: "source" as const, topic: null, options: [], parts: [], source_id: id,
      question: isDraft ? `“${title}” looks like a draft. Should customers see what it says?`
        : `“${title}” looks like it's from ${concern}. Is it still right?`,
      hint: isDraft ? "If not, we'll leave out everything that is only in this file."
        : "If not, we'll leave out everything that only it says.",
    };
  });
}

export function conflictQuestions(conflicts: Conflict[]): Question[] {
  const questions: Question[] = [];

  // Days with the same disagreement become one question: "Monday to Friday".
  const hours = conflicts.filter(({ topic }) => topic === "hours");
  const signature = ({ sides }: Conflict) =>
    sides.map((side) => `${side[0].value}@${labels(side)}`).sort().join("|");
  for (const same of Map.groupBy(hours, signature).values()) {
    questions.push({
      ...conflict("hours", `Which hours are right for ${nameDays(same.map(({ name }) => name))}?`, "We found different times."),
      options: same[0].sides.map(([first]) => {
        const alike = same.flatMap(({ sides }) => sides.filter((side) => side[0].value === first.value)).flat();
        return { label: first.value, detail: labels(alike), factIds: alike.map(({ id }) => id) };
      }),
    });
  }

  const others = conflicts.filter(({ topic }) => topic !== "hours");
  const isPairOfSources = ({ topic, sides }: Conflict) => topic === "prices" && sides.length === 2;
  const pairs = Map.groupBy(others, (item) =>
    isPairOfSources(item) ? item.sides.map(labels).sort().join("|") : "single",
  );
  for (const [key, same] of pairs) {
    const single = same.map(oneConflict);
    if (key === "single" || same.length < MANY) questions.push(...single);
    else questions.push(manyPrices(same, single));
  }
  return questions;
}

function oneConflict({ topic, name, sides }: Conflict): Question {
  return {
    ...conflict(
      topic,
      topic === "prices" ? `What is the right price for “${name}”?` : `What is right for “${name}”?`,
      topic === "prices" ? "We found different prices." : "We found different answers.",
    ),
    options: sides.map((side) => ({
      // The longest wording keeps the most conditions.
      label: side.toSorted((a, b) => b.value.length - a.value.length)[0].value,
      detail: labels(side),
      factIds: side.map(({ id }) => id),
    })),
  };
}

/** An old and a new price list would otherwise ask the same thing 30 times. */
function manyPrices(conflicts: Conflict[], parts: Question[]): Question {
  const sources = [...new Set(conflicts[0].sides.map(labels))];
  return {
    ...conflict("prices", "Which price list is right?", `These two have different prices for ${conflicts.length} things.`),
    options: sources.map((source) => {
      const facts = conflicts.flatMap(({ sides }) => sides.filter((side) => labels(side) === source)).flat();
      const example = facts[0];
      return { label: source, detail: `For example: ${example.name}, ${example.value}`, factIds: facts.map(({ id }) => id) };
    }),
    parts,
  };
}

const conflict = (topic: Topic, question: string, hint: string): Omit<Question, "options"> => ({
  kind: "conflict", topic, question, hint, parts: [], source_id: null,
});

const labels = (facts: Fact[]) =>
  [...new Set(facts.map(({ source_label, status }) => (status === "approved" ? `${source_label} (used now)` : source_label)))]
    .sort().join(", ");

/** What customers nearly always ask, when nothing we read answers it. */
export function gapQuestions(facts: Pick<Fact, "topic">[], extra: { topic: Topic; question: string }[]): Question[] {
  const known = new Set(facts.map(({ topic }) => topic));
  // "A family hair salon doing braids and cuts" already says what they do.
  if (known.has("about") || known.has("prices")) known.add("services");
  const gap = (topic: Topic, question: string): Question => ({
    kind: "gap", topic, question, hint: null, options: [], parts: [], source_id: null,
  });
  const missing = topics.flatMap((topic) => ("ask" in topic && !known.has(topic.id) ? gap(topic.id, topic.ask) : []));
  // A business with nothing yet has enough questions already.
  const room = missing.length > MAX_EXTRA_QUESTIONS ? 0 : MAX_EXTRA_QUESTIONS;
  return [...missing, ...extra.slice(0, room).map(({ topic, question }) => gap(topic, question))];
}

/** "draft", a past year, or null. Read from the title and the first lines only. */
export function findConcern(title: string, text: string, isWebsite: boolean, thisYear: number): string | null {
  const start = `${title.replace(/[_-]/g, " ")}\n${text.slice(0, 300)}`;
  if (/\bdraft\b|\bnot final\b/i.test(start)) return "draft";
  if (isWebsite) return null; // "Since 2014" and copyright years say nothing about age.
  const years = (start.match(/\b20\d\d\b/g) ?? []).map(Number).filter((year) => year <= thisYear + 1);
  const latest = Math.max(...years);
  return years.length > 0 && latest < thisYear ? String(latest) : null;
}
