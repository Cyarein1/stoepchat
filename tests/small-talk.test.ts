import { describe, expect, it, vi } from "vitest";
import { answerQuestion, type AnswerDependencies } from "@/lib/ai/answer";
import { SORT_PROMPT } from "@/lib/ai/sort";
import { HANDOVER_MESSAGE } from "@/lib/chat/messages";
import { findSmallTalk, type SmallTalk } from "@/lib/chat/small-talk";
import { asideReply } from "@/lib/chat/small-talk-replies";
import { findEscalationTrigger } from "@/lib/escalation/rules";
import type { ChatTurn } from "@/lib/language/follow-up";

describe("findSmallTalk", () => {
  const examples: Record<SmallTalk, string[]> = {
    greeting: ["Hi", "hello!", "Good morning", "Hi there 👋", "Sawubona", "Hi good morning", "?"],
    how_are_you: [
      "How are you", "how are you?", "Hello, how are you?", "Hi team how r u today", "How's it going?", "what's up", "Unjani?", "Sawubona, ninjani",
      "How are you doing this morning?", "I'm fine and you?", "Good thanks, how are you?", "How are things",
    ],
    wishes: ["Happy new year!", "Hi, merry Christmas to you all", "Compliments of the season", "Have a nice day"],
    thanks: ["Thanks", "Thank you so much!", "ok thanks", "Dankie", "Ngiyabonga", "thanks bye"],
    about_bot: ["Are you a bot?", "is this a real person?", "Am I talking to a robot or a person?", "Hi, who are you?", "What's your name?", "what can you do"],
    nothing: ["ok", "Cool", "👍", "...", "ok great", "lol", "hahaha", "no thanks", "I'm good thanks", "That's all"],
  };
  it.each(Object.entries(examples).flatMap(([kind, list]) => list.map((message) => [kind, message])))(
    "%s: %s", (kind, message) => expect(findSmallTalk(message)).toBe(kind));

  it.each([
    "Hi, how much is a wash?", "Morning wash price", "ok but are you open?", "Are you open on Good Friday?", "yes", "Thanks but I want a refund", "price",
    "How are you going to fix my car?", "How are you, I want a refund", "Are you a person I can complain to?", "I'm not fine", "How is my car?",
    "What's up with my car?", "Happy new year, are you open on Saturday?", "Are you open on Christmas?", "Are you good with gearboxes?", "I want to speak to a real person", "is there a person there", "no hot water", "who are you using for parts?",
  ])("a question: %s", (message) => expect(findSmallTalk(message)).toBeNull());
});

function ask(question: string, { kind = "for_the_team", earlier = [], model, chunks = [{ id: "c1", title: "Prices", content: "A wash is R120." }], ...rest }: {
  kind?: string; earlier?: ChatTurn[]; model?: unknown; chunks?: { id: string; title: string; content: string }[];
} & Partial<AnswerDependencies> = {}) {
  const deps = {
    retrieve: vi.fn(async () => chunks),
    generate: vi.fn(async () => model ?? { answer: "", source_chunk_ids: [], needs_human: true, reason: null }),
    translate: vi.fn(async () => null as unknown),
    connect: vi.fn(async () => null),
    sort: vi.fn(async () => ({ reason: "", kind }) as unknown),
    ...rest,
  };
  return { deps, reply: answerQuestion({ businessName: "Shine", question, earlier }, deps) };
}
const team = (text: string): ChatTurn => ({ from: "business", text });

describe("what the bot deals with itself", () => {
  it("answers small talk at once, without the search, the model or the owner", async () => {
    const { deps, reply } = ask("How are you?");
    expect(await reply).toEqual({ kind: "aside", about: "how_are_you", text: asideReply("how_are_you", "Shine", false) });
    for (const step of Object.values(deps)) expect(step).not.toHaveBeenCalled();
  });

  it("greets back in isiZulu", async () => {
    expect(await ask("Unjani?").reply).toMatchObject({ text: asideReply("how_are_you", "Shine", true) });
  });

  it("does not start over when somebody asks 'hello?' while the team has the question", async () => {
    expect(await ask("hello?", { earlier: [team(HANDOVER_MESSAGE)] }).reply).toMatchObject({ about: "waiting" });
    expect(await ask("hello?", { earlier: [team(asideReply("waiting", "Shine", false))] }).reply).toMatchObject({ about: "waiting" });
    expect(await ask("hello", { earlier: [team(HANDOVER_MESSAGE), team("Yes, bring it in.")] }).reply).toMatchObject({ about: "greeting" });
  });

  it.each([
    ["nothing matches", { chunks: [] }],
    ["the information does not cover it", {}],
    ["the model answered without a source", { model: { answer: "Paris!", source_chunk_ids: [], needs_human: false, reason: null } }],
  ])("keeps an unrelated question away from the owner when %s", async (_name, setup) => {
    const { deps, reply } = ask("What is the capital of France?", { kind: "unrelated", ...setup });
    expect(await reply).toEqual({ kind: "aside", about: "unrelated", text: asideReply("unrelated", "Shine", false) });
    expect(deps.sort).toHaveBeenCalledWith(SORT_PROMPT, JSON.stringify({ business_name: "Shine", message: "What is the capital of France?" }));
  });
});

describe("what still goes to the owner", () => {
  it("is a real question without an answer", async () => {
    expect(await ask("Do you have wifi?").reply).toEqual({ kind: "handover", reason: "not_covered" });
  });

  // Whatever the model says: these never get as far as sorting.
  it.each([["I want a refund", "money"], ["Hi, you ruined my car", "complaint"], ["Can I speak to a person?", "person"]])(
    "is '%s', even if the model would call it chat", async (question, reason) => {
      const { deps, reply } = ask(question, { kind: "chat" });
      expect(await reply).toEqual({ kind: "handover", reason });
      expect(deps.sort).not.toHaveBeenCalled();
    });

  it("is an answer with a price that is not in the information", async () => {
    const { deps, reply } = ask("How much is a wash?", { kind: "chat", model: { answer: "It is R99.", source_chunk_ids: ["S1"], needs_human: false, reason: null } });
    expect(await reply).toEqual({ kind: "handover", reason: "unsupported_amount" });
    expect(deps.sort).not.toHaveBeenCalled();
  });

  it.each([
    ["fails", async () => { throw new Error("503"); }],
    ["is cut off", async () => null],
    ["makes up a kind", async () => ({ reason: "", kind: "boring" })],
  ])("is everything when the sorting %s", async (_name, sort) => {
    expect(await ask("Do you have wifi?", { sort }).reply).toEqual({ kind: "handover", reason: "not_covered" });
  });
});

it("tells people how to reach the team in words that really work", () => {
  for (const isiZulu of [false, true]) {
    for (const about of ["about_bot", "unrelated"] as const) {
      const word = asideReply(about, "Shine", isiZulu).match(/"(.+?)"/)![1];
      expect(findEscalationTrigger(word)).toBe("person");
    }
  }
});
