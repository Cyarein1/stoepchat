import { describe, expect, it, vi } from "vitest";
import { answerQuestion } from "@/lib/ai/answer";
import { replyToCustomer, type ChatDependencies } from "@/lib/chat/reply";
import { chatRequestSchema, contactRequestSchema } from "@/lib/validation/chat";

const source = { id: "uuid-1", title: "Prices", content: "Gents cut R120." };

/** The real answering rules, with only the search and the model faked. */
function chat({ chunks = [source], model }: { chunks?: (typeof source)[]; model?: unknown } = {}) {
  const calls: string[] = [];
  const deps = {
    answer: (question: string) =>
      answerQuestion(
        { businessName: "Salon", question },
        { retrieve: async () => chunks, generate: async () => model, translate: async () => ({ language: "english", translation: "" }), connect: async () => null, sort: async () => null },
      ),
    saveMessage: vi.fn(async (role: string) => void calls.push(`save ${role}`)),
    escalate: vi.fn(async (reason: string) => (calls.push(`escalate ${reason}`), "esc-1")),
    onAnswerError: vi.fn(),
  } satisfies ChatDependencies;
  return { deps, calls };
}

const good = { answer: "A gents cut is R120.", source_chunk_ids: ["S1"], needs_human: false, reason: null };

describe("replyToCustomer", () => {
  it("answers and saves both sides when the information covers it", async () => {
    const { deps } = chat({ model: good });
    expect(await replyToCustomer("How much is a gents cut?", deps)).toEqual({
      kind: "answer", text: "A gents cut is R120.", sourceTitles: ["Prices"],
    });
    expect(deps.saveMessage).toHaveBeenLastCalledWith("bot", "A gents cut is R120.",
      expect.objectContaining({ sourceChunkIds: ["uuid-1"], usedCalendar: false }));
    expect(deps.escalate).not.toHaveBeenCalled();
  });

  // Every trigger in section 4 of the build guide.
  it.each([
    ["nothing is similar enough", "Do you do nails?", { chunks: [] }, "no_match"],
    ["the model asks for a person", "Do you do nails?", { model: { ...good, needs_human: true } }, "not_covered"],
    ["the model output is invalid", "Gents cut?", { model: "oops" }, "invalid_output"],
    ["the answer names no source", "Gents cut?", { model: { ...good, source_chunk_ids: [] } }, "invalid_output"],
    ["the answer names an unknown source", "Gents cut?", { model: { ...good, source_chunk_ids: ["S9"] } }, "invalid_output"],
    ["the price is invented", "Gents cut?", { model: { ...good, answer: "It is R99." } }, "unsupported_amount"],
    ["it is about a refund", "I want a refund", { model: good }, "money"],
    ["it is about a discount", "Any discount?", { model: good }, "money"],
    ["it is about cancelling", "Please cancel it", { model: good }, "money"],
    ["it is about a booking change", "Can I move my booking to Friday?", { model: good }, "money"],
    ["it is about a payment problem", "I was charged twice", { model: good }, "money"],
    ["the customer is upset", "Your service is terrible", { model: good }, "complaint"],
    ["the customer wants a person", "Can I talk to someone?", { model: good }, "person"],
  ])("escalates when %s", async (_name, question, setup, reason) => {
    const { deps, calls } = chat(setup);
    expect(await replyToCustomer(question, deps)).toEqual({
      kind: "handover", text: "Let me check with the team and get back to you.", escalationId: "esc-1",
    });
    expect(deps.escalate).toHaveBeenCalledWith(reason, question);
    // Queued before the promise is made.
    expect(calls).toEqual(["save customer", `escalate ${reason}`, "save bot"]);
  });

  it("hands over instead of failing when OpenAI is down", async () => {
    const { deps } = chat();
    const down = { ...deps, answer: async () => Promise.reject(new Error("503")) };
    expect((await replyToCustomer("Gents cut?", down)).kind).toBe("handover");
    expect(deps.escalate).toHaveBeenCalledWith("unavailable", "Gents cut?");
    expect(deps.onAnswerError).toHaveBeenCalled();
  });

  it("does not promise a reply if the question could not be queued", async () => {
    const { deps, calls } = chat();
    deps.escalate.mockRejectedValue(new Error("database down"));
    await expect(replyToCustomer("I want a refund", deps)).rejects.toThrow();
    expect(calls).toEqual(["save customer"]);
  });
});

describe("chat request validation", () => {
  const token = crypto.randomUUID();
  const contact = { slug: "salon", token, name: "Sipho Dlamini", email: "Sipho@Example.test ", consent: true };

  it("accepts normal contact details and tidies the email", () => {
    expect(contactRequestSchema.parse(contact).email).toBe("sipho@example.test");
  });

  it.each(["Zoë", "O'Brien", "J.P. van der Merwe", "Nomvula-Rose", "李"])("accepts the name %s", (name) => {
    expect(contactRequestSchema.safeParse({ ...contact, name }).success).toBe(true);
  });

  it.each(["", "win at scam.com", "https://x", "Call 0821234567", "a\nb"])("refuses the name %j", (name) => {
    expect(contactRequestSchema.safeParse({ ...contact, name }).success).toBe(false);
  });

  it.each([false, undefined, "true"])("refuses contact details without real consent: %s", (consent) => {
    expect(contactRequestSchema.safeParse({ ...contact, consent }).success).toBe(false);
  });

  it.each([
    { slug: "salon", question: "   " }, { slug: "salon", question: "x".repeat(501) },
    { slug: "../admin", question: "hi" }, { slug: "salon", question: "hi", token: "1" }, null,
  ])("refuses a bad chat request %#", (body) => {
    expect(chatRequestSchema.safeParse(body).success).toBe(false);
  });
});
