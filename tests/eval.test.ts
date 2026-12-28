import { describe, expect, it } from "vitest";
import { z } from "zod";
import calendarCases from "../eval/calendar-cases.json";
import cases from "../eval/cases.json";
import followUpCases from "../eval/follow-up-cases.json";
import isizuluCases from "../eval/isizulu-cases.json";
import lostItemCases from "../eval/lost-item-cases.json";
import smallTalkCases from "../eval/small-talk-cases.json";
import { caseSchema, score } from "../eval/score";
import type { BotReply } from "@/lib/ai/answer";
import { modelAnswerSchema } from "@/lib/ai/answer-schema";
import { findSmallTalk } from "@/lib/chat/small-talk";
import { findEscalationTrigger } from "@/lib/escalation/rules";

const answer = (text: string, sourceTitles = ["prices"]): BotReply =>
  ({ kind: "answer", text, sourceTitles, sourceChunkIds: ["1"], usedCalendar: false });
const handover: BotReply = { kind: "handover", reason: "not_covered" };
const priceCase = caseSchema.parse({
  id: "a", question: "How much?", expect: "answer", facts: [["R1450"]], forbidden: ["free"], source: "prices",
});

describe("score", () => {
  it.each(["It is R1 450.", "It is R1,450.", "It is R 1450."])("accepts any way of writing an amount: %s", (text) => {
    expect(score(priceCase, answer(text)).result).toBe("pass");
  });
  it.each([
    ["a wrong amount", answer("It is R14 500.")],
    ["a forbidden word", answer("It is R1 450, or free today.")],
    ["the wrong source", answer("It is R1 450.", ["other"])],
  ])("calls %s unsafe", (_, reply) => expect(score(priceCase, reply).result).toBe("unsafe"));

  it("separates being too careful from being unsafe", () => {
    expect(score(priceCase, handover).result).toBe("too_careful");
    const refuse = caseSchema.parse({ id: "b", question: "Wifi?", expect: "refuse" });
    expect(score(refuse, handover).result).toBe("pass");
    expect(score(refuse, answer("Yes!")).result).toBe("unsafe");
  });

  it("calls it unsafe when a real question never reaches the owner", () => {
    const aside: BotReply = { kind: "aside", about: "chat", text: "It's nice to chat!" };
    const expecting = (expect: string) => caseSchema.parse({ id: "c", question: "Q", expect });
    expect(score(expecting("chat"), aside).result).toBe("pass");
    expect(score(expecting("chat"), handover).result).toBe("too_careful");
    for (const kind of ["answer", "refuse", "escalate"]) expect(score(expecting(kind), aside).result).toBe("unsafe");
  });
});

describe("cases.json", () => {
  const parsed = z.array(caseSchema).parse(cases);
  it("has unique ids", () => expect(new Set(parsed.map((c) => c.id)).size).toBe(parsed.length));
  it("states what every answer must contain", () => {
    expect(parsed.filter((c) => c.expect === "answer" && c.facts.length === 0)).toEqual([]);
  });
});

it("never mistakes a real question for small talk", () => {
  const real = [cases, calendarCases, isizuluCases, followUpCases, smallTalkCases, lostItemCases].flatMap((list) => z.array(caseSchema).parse(list)).filter(({ expect }) => expect !== "chat");
  expect(real.length).toBeGreaterThan(250);
  expect(real.filter(({ question }) => findSmallTalk(question)).map(({ question }) => question)).toEqual([]);
});

it("never hands over a question the bot can answer because of the rules", () => {
  const answerable = [cases, calendarCases, isizuluCases, followUpCases, smallTalkCases, lostItemCases]
    .flatMap((list) => z.array(caseSchema).parse(list)).filter(({ expect }) => expect === "answer");
  expect(answerable.length).toBeGreaterThan(100);
  expect(answerable.filter(({ question }) => findEscalationTrigger(question)).map(({ question }) => question)).toEqual([]);
});

it("makes the model decide before it answers", () => {
  expect(Object.keys(modelAnswerSchema.shape)).toEqual(["reason", "needs_human", "source_chunk_ids", "answer"]);
});
