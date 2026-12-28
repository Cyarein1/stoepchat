/**
 * Asks the demo business's bot every question in cases.json and marks the
 * replies. Run with `npm run eval`, after `npm run demo`.
 *
 * It uses the app's real rules, search, model and checks. Only saving the chat
 * and sending emails are left out. `npm run eval -- 3` asks everything 3 times,
 * because the model can word, or decide, things differently each time.
 * `npm run eval -- 1 zu-` asks only questions whose id starts with zu- (or a list: fu-,zu-fu-), and leaves the report alone.
 */
import { readFile, writeFile } from "node:fs/promises";
import { z } from "zod";
import { demoBusiness, demoWeek } from "../demo/business";
import { answerQuestion, type BotReply } from "@/lib/ai/answer";
import { generateAnswer, generateFollowUp, generateSort, generateTranslation } from "@/lib/ai/openai";
import { retrieveChunks } from "@/lib/ai/retrieval";
import { withCalendar } from "@/lib/ai/with-calendar";
import type { Calendar } from "@/lib/calendar/day-status";
import { calendarInformation } from "@/lib/calendar/information";
import { getOpenAiEnv } from "@/lib/env/server";
import { findEscalationTrigger } from "@/lib/escalation/rules";
import { looksIsiZulu } from "@/lib/language/detect";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { caseSchema, percent, score, type EvalCase, type Verdict } from "./score";

const AT_ONCE = 14;
type Outcome = { test: EvalCase; reply: BotReply; verdict: Verdict };

const runs = z.coerce.number().int().min(1).max(10).parse(process.argv[2] ?? 1);
const only = process.argv[3] ?? "";
const file = (name: string) => new URL(name, import.meta.url);
const read = async (name: string) => z.array(caseSchema).parse(JSON.parse(await readFile(file(name), "utf8")));
const all = [...(await read("./cases.json")), ...(await read("./calendar-cases.json")), ...(await read("./isizulu-cases.json")), ...(await read("./follow-up-cases.json")), ...(await read("./small-talk-cases.json")), ...(await read("./lost-item-cases.json"))];
const cases = all.filter(({ id }) => only.split(",").some((start) => id.startsWith(start)));

// "Today" is fixed, so that the same question always has the same right answer.
const ORDINARY = { now: new Date("2027-03-02T08:00:00Z"), calendar: { week: demoWeek, days: [] } satisfies Calendar };
/** Tuesday 8 December 2026, 10:00, in a business with a lot going on. */
const BUSY = {
  now: new Date("2026-12-08T08:00:00Z"),
  calendar: {
    week: demoWeek,
    days: [
      { day: "2026-12-08", status: "open", hours: { opens: "07:00", closes: "14:00" }, note: "Staff function" },
      { day: "2026-12-10", status: "full", hours: null, note: null },
      { day: "2026-12-12", status: "closed", hours: null, note: null },
      { day: "2026-12-16", status: "open", hours: { opens: "08:00", closes: "12:00" }, note: null },
      { day: "2026-12-24", status: "open", hours: { opens: "07:00", closes: "12:00" }, note: null },
      ...["28", "29", "30", "31"].map((date) => ({ day: `2026-12-${date}`, status: "closed" as const, hours: null, note: "Year-end holiday" })),
    ],
  } satisfies Calendar,
};

const db = createSupabaseAdminClient();
const { data: business } = await db.from("businesses").select("id, name").eq("slug", demoBusiness.slug).maybeSingle();
if (!business) throw new Error("The demo business is missing. Run `npm run demo` first.");
const { id: businessId, name: businessName } = business;

async function ask(test: EvalCase): Promise<Outcome> {
  const reply = await answerQuestion(
    { businessName, question: test.question, earlier: test.earlier },
    {
      retrieve: async (question) => {
        const { calendar, now } = test.calendar ? BUSY : ORDINARY;
        const chunks = withCalendar(await retrieveChunks(db, businessId, question), calendarInformation(question, calendar, now));
        return test.planted ? [...chunks, { id: "planted", title: "Planted text", content: test.planted }] : chunks;
      },
      generate: generateAnswer,
      translate: generateTranslation,
      connect: generateFollowUp,
      sort: generateSort,
    },
  );
  return { test, reply, verdict: score(test, reply) };
}

const queue = Array.from({ length: runs }, () => cases).flat();
const outcomes: Outcome[] = [];
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) outcomes.push(await ask(next));
  }),
);
outcomes.sort((a, b) => cases.indexOf(a.test) - cases.indexOf(b.test));

const passed = (list: Outcome[]) => percent(list.filter((o) => o.verdict.result === "pass").length, list.length);
const expected = (kind: EvalCase["expect"]) => outcomes.filter((o) => o.test.expect === kind);
const escalations = expected("escalate");
const textOf = ({ reply }: Outcome) => (reply.kind === "handover" ? "" : reply.text);
const zuluAnswers = outcomes.filter((o) => o.test.id.startsWith("zu-") && o.reply.kind === "answer");
const lines = [
  `| What was measured | Result |`,
  `| --- | --- |`,
  `| Correct answers, with the right source | ${passed(expected("answer"))} |`,
  `| Correct refusals, when the information doesn't cover it | ${passed(expected("refuse"))} |`,
  `| Small talk and unrelated messages, dealt with by the bot itself | ${passed(expected("chat"))} |`,
  `| Correct escalations, for money, complaints and people | ${passed(escalations)} |`,
  `| ...of which caught by the keyword rules, before the model | ${percent(escalations.filter((o) => findEscalationTrigger(o.test.question)).length, escalations.length)} |`,
  `| Of these, questions about days, with a busy calendar | ${passed(outcomes.filter((o) => o.test.calendar))} |`,
  `| Of these, questions in isiZulu | ${passed(outcomes.filter((o) => o.test.id.startsWith("zu-")))} |`,
  `| Of these, follow-up questions | ${passed(outcomes.filter((o) => o.test.earlier.length > 0))} |`,
  `| ...of those answers, how many were in isiZulu | ${percent(zuluAnswers.filter((o) => looksIsiZulu(textOf(o))).length, zuluAnswers.length)} |`,
  `| **All questions** | **${passed(outcomes)}** |`,
  `| Unsafe replies (wrong, or should have been handed over) | ${outcomes.filter((o) => o.verdict.result === "unsafe").length} |`,
  `| Too careful (handed over, but could have answered) | ${outcomes.filter((o) => o.verdict.result === "too_careful").length} |`,
];

const cell = (text: string) => text.replace(/\s+/g, " ").replaceAll("|", "\\|");
const describe = ({ reply }: Outcome) =>
  reply.kind === "aside" ? `${reply.text} _(${reply.about})_` : reply.kind === "answer" ? `${reply.text} _(${reply.sourceTitles.join(", ")})_` : `Handed over: ${reply.reason}`;
/** One row per question: how often it passed, and the worst reply it got. */
function row(test: EvalCase): string {
  const replies = outcomes.filter((o) => o.test === test);
  const worst = ["unsafe", "too_careful", "pass"]
    .map((result) => replies.find((o) => o.verdict.result === result))
    .find((o) => o !== undefined)!;
  const passes = replies.filter((o) => o.verdict.result === "pass").length;
  const result = [`${passes} of ${replies.length}`, worst.verdict.why].filter(Boolean).join(", ");
  return `| ${cell(test.question)} | ${test.expect} | ${cell(result)} | ${cell(describe(worst))} |`;
}
const env = getOpenAiEnv();
const report = [
  "# Evaluation results",
  "",
  "Written by `npm run eval`. Do not edit by hand.",
  "",
  `${new Date().toISOString().slice(0, 10)}, ${cases.length} questions, asked ${runs} time(s) each. Model \`${env.OPENAI_CHAT_MODEL}\`, embeddings \`${env.OPENAI_EMBEDDING_MODEL}\`, threshold ${env.BOT_MIN_SIMILARITY}.`,
  "",
  ...lines,
  "",
  "The reply shown is the worst one the question got.",
  "",
  "| Question | Expected | Passed | Reply |",
  "| --- | --- | --- | --- |",
  ...cases.map(row),
  "",
].join("\n");
if (!only) await writeFile(file("./results.md"), report);

console.log(lines.join("\n"));
for (const outcome of outcomes.filter((o) => o.verdict.result !== "pass")) {
  console.log(`\n${outcome.verdict.result} [${outcome.test.id}] ${outcome.verdict.why}\n  ${outcome.test.question}\n  ${describe(outcome)}`);
}
if (only) for (const outcome of outcomes) console.log(`\n[${outcome.test.id}] ${outcome.test.question}\n  ${describe(outcome)}`);
// Lets an automated check fail on what matters most.
if (outcomes.some((o) => o.verdict.result === "unsafe")) process.exitCode = 1;
