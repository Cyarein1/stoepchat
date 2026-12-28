import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { answerQuestion } from "@/lib/ai/answer";
import { customerName, replyOption, type ChatContact } from "@/lib/chat/contact";
import { HANDOVER_MESSAGE } from "@/lib/chat/messages";
import { findEscalationTrigger } from "@/lib/escalation/rules";
import { isFinal, isTemporary } from "@/lib/whatsapp/errors";
import { readWebhook } from "@/lib/whatsapp/payload";
import { MAX_LENGTH, respond, type Chat, type RespondDependencies } from "@/lib/whatsapp/respond";
import { isSignedByMeta } from "@/lib/whatsapp/signature";
import { findSmallTalk } from "@/lib/whatsapp/small-talk";
import * as wording from "@/lib/whatsapp/wording";

describe("isSignedByMeta", () => {
  const secret = "an-app-secret-for-tests";
  const body = '{"entry":[],"name":"Zoë"}';
  const sign = (text: string, key = secret) => `sha256=${createHmac("sha256", key).update(text).digest("hex")}`;

  it("accepts only this exact text, signed with our secret", () => {
    expect(isSignedByMeta(body, sign(body), secret)).toBe(true);
    expect(isSignedByMeta(`${body} `, sign(body), secret)).toBe(false);
    expect(isSignedByMeta(body, sign(body, "another-secret"), secret)).toBe(false);
    for (const header of [null, "", "sha256=", "nonsense"]) expect(isSignedByMeta(body, header, secret)).toBe(false);
  });
});

/** Meta's format, as in its documentation. */
function webhook(value: object, field = "messages") {
  return { object: "whatsapp_business_account", entry: [{ id: "9", changes: [{ field, value: {
    messaging_product: "whatsapp", metadata: { display_phone_number: "27115550100", phone_number_id: "12345" }, ...value,
  } }] }] };
}
const text = { from: "27820000000", from_user_id: "ZA.77", id: "wamid.1", timestamp: "1798358400", type: "text", text: { body: " Hi " } };
const contacts = [{ profile: { name: "Sipho" }, wa_id: "27820000000", user_id: "ZA.77" }];

describe("readWebhook", () => {
  it("reads a text message", () => {
    expect(readWebhook(webhook({ contacts, messages: [text] })).messages).toEqual([{
      id: "wamid.1", phoneNumberId: "12345", userId: "ZA.77", phone: "27820000000", name: "Sipho",
      isText: true, body: "Hi", sentAt: "2026-12-27T08:00:00.000Z",
    }]);
  });

  it("reads a customer who hides their number", () => {
    const hidden = { ...text, from: undefined };
    const [message] = readWebhook(webhook({
      contacts: [{ profile: { name: "Sipho", username: "sipho" }, user_id: "ZA.77" }], messages: [hidden],
    })).messages;
    expect(message).toMatchObject({ userId: "ZA.77", phone: null, name: "Sipho" });
  });

  it("keeps the words under a photo, but knows it is a photo", () => {
    const image = { ...text, type: "image", text: undefined, image: { id: "5", caption: "Can you fix this?" } };
    expect(readWebhook(webhook({ contacts, messages: [image] })).messages[0]).toMatchObject({ isText: false, body: "Can you fix this?" });
    const voice = { ...text, type: "audio", text: undefined, audio: { id: "5" } };
    expect(readWebhook(webhook({ contacts, messages: [voice] })).messages[0]).toMatchObject({ isText: false, body: "" });
  });

  it("ignores reactions, and one strange message does not hide the others", () => {
    const messages = [{ ...text, type: "reaction" }, { odd: true }, null, { ...text, id: "wamid.2" }];
    expect(readWebhook(webhook({ contacts, messages })).messages.map(({ id }) => id)).toEqual(["wamid.2"]);
  });

  it("notices a new number and an undelivered message", () => {
    const system = { ...text, type: "system", system: { type: "user_changed_number", user_id: "ZA.88", previous_user_id: "ZA.77" } };
    const statuses = [{ id: "wamid.a", status: "delivered" }, { id: "wamid.b", status: "failed", errors: [{ code: 131026 }] }];
    const events = readWebhook(webhook({ messages: [system], statuses }));
    expect(events.newIds).toEqual([{ phoneNumberId: "12345", from: "ZA.77", to: "ZA.88" }]);
    expect(events.failures).toEqual([{ phoneNumberId: "12345", messageId: "wamid.b", code: 131026 }]);
    expect(events.messages).toEqual([]);
  });

  it("survives anything else", () => {
    const nothing = { messages: [], failures: [], newIds: [] };
    for (const odd of [null, "x", {}, { entry: [] }, { entry: [{ changes: [{ field: "messages", value: null }] }] }, webhook({ messages: [text] }, "account_update")]) {
      expect(readWebhook(odd)).toEqual(nothing);
    }
  });

  it("keeps a name to one short line", () => {
    const name = `Si\npho\u202e${"x".repeat(200)}`;
    const [message] = readWebhook(webhook({ contacts: [{ ...contacts[0], profile: { name } }], messages: [text] })).messages;
    expect(message.name).toMatch(/^Si pho x+$/);
    expect(message.name!.length).toBeLessThanOrEqual(80);
  });
});

describe("findSmallTalk", () => {
  it.each(["Hi", "hello!", "Good morning", "Hi there 👋", "Sawubona", "Hello, how are you?", "Hi good morning", "?"])(
    "greeting: %s", (message) => expect(findSmallTalk(message)).toBe("greeting"));
  it.each(["Thanks", "Thank you so much!", "ok thanks", "Dankie", "Ngiyabonga", "thanks bye"])(
    "thanks: %s", (message) => expect(findSmallTalk(message)).toBe("thanks"));
  it.each(["ok", "Cool", "👍", "...", "ok great"])("nothing: %s", (message) => expect(findSmallTalk(message)).toBe("nothing"));
  it.each(["Hi, how much is a wash?", "Morning wash price", "ok but are you open?", "Are you open on Good Friday?", "yes", "Thanks but I want a refund", "price"])(
    "a question: %s", (message) => expect(findSmallTalk(message)).toBeNull());
});

function setUp(chat: Partial<Chat> = {}) {
  const said: string[] = [];
  const heard: string[] = [];
  const generate = vi.fn(async () => ({ answer: "A wash is R120.", source_chunk_ids: ["S1"], needs_human: false, reason: null }));
  const deps = {
    hear: vi.fn(async (message: string) => void heard.push(message)),
    say: vi.fn(async (message: string) => void said.push(message)),
    reopen: vi.fn(async () => {}),
    escalate: vi.fn(async () => "esc-1"),
    // The real rules for what must go to a person. Only search and model are fake.
    answer: vi.fn((question: string) => answerQuestion({ businessName: "Shine", question }, {
      retrieve: async () => [{ id: "c1", title: "Prices", content: "A wash is R120." }],
      generate, translate: async () => null, connect: async () => null,
    })),
    onAnswerError: vi.fn(),
  } satisfies RespondDependencies;
  const business = { name: "Shine", phone: "011 555 0100", bot_greeting: "Hi! Ask us anything." };
  const send = (...messages: (string | { isText: boolean; body: string })[]) => respond(
    messages.map((message) => (typeof message === "string" ? { isText: true, body: message } : message)),
    { business, isNew: false, state: "open", ...chat }, deps,
  );
  return { deps, said, heard, send, generate };
}
const ENGLISH = wording.smallTalk(false);
const photo = (body = "") => ({ isText: false, body });

describe("respond", () => {
  it("answers one question sent as three messages once", async () => {
    const { deps, said, heard, send } = setUp();
    expect(await send("Hi", "how much", "is a wash?")).toBeNull();
    expect(deps.answer).toHaveBeenCalledExactlyOnceWith("Hi\nhow much\nis a wash?");
    expect(heard).toHaveLength(1);
    expect(said).toEqual(["A wash is R120."]);
  });

  it("tells every new customer it is automated and how to reach a person", async () => {
    for (const first of ["Hi", "How much is a wash?", photo()]) {
      const { said, send } = setUp({ isNew: true });
      await send(first);
      expect(said[0]).toContain("automated assistant");
      expect(said[0]).toContain(`Type "person"`);
      expect(said).toHaveLength(first === "Hi" ? 1 : 2);
    }
    expect(findEscalationTrigger("person")).toBe("person");
    expect(findEscalationTrigger("Person please!")).toBe("person");
    expect(findEscalationTrigger("price per person")).toBeNull();
  });

  it("does not send small talk to the owner or the model", async () => {
    for (const [message, reply] of [["Hello", ENGLISH.helloAgain], ["Thanks!", ENGLISH.youAreWelcome], ["ok", undefined]] as const) {
      const { deps, said, send } = setUp();
      expect(await send(message)).toBeNull();
      expect(said[0]).toBe(reply);
      expect(deps.answer).not.toHaveBeenCalled();
      expect(deps.escalate).not.toHaveBeenCalled();
    }
  });

  it("hands over what must go to a person", async () => {
    const { deps, said, send, generate } = setUp();
    expect(await send("I want a refund")).toBe("esc-1");
    expect(said).toEqual([HANDOVER_MESSAGE]);
    expect(deps.escalate).toHaveBeenCalledWith("money", "I want a refund");
    expect(generate).not.toHaveBeenCalled();
  });

  it("hands over a very long message instead of guessing", async () => {
    const { deps, send } = setUp();
    expect(await send("a ".repeat(MAX_LENGTH))).toBe("esc-1");
    expect(deps.escalate).toHaveBeenCalledWith("long_message", expect.any(String));
    expect(deps.answer).not.toHaveBeenCalled();
    const complaint = setUp();
    await complaint.send(`${"a ".repeat(MAX_LENGTH)} this is unacceptable`);
    expect(complaint.deps.escalate).toHaveBeenCalledWith("complaint", expect.any(String));
  });

  it("never answers around a photo or voice note", async () => {
    const { deps, said, heard, send } = setUp();
    await send("How much for this?", photo());
    expect(said).toEqual([wording.TEXT_ONLY]);
    expect(heard[0]).toContain(wording.NOT_READABLE);
    expect(deps.answer).not.toHaveBeenCalled();
  });

  it("sends a complaint with a photo to the owner", async () => {
    expect(await setUp().send(photo("You scratched my car, this is unacceptable"))).toBe("esc-1");
  });

  it("reopens a late question when the customer writes back", async () => {
    for (const message of ["yes please", "ok", "hi", "still waiting"]) {
      const { deps, said, send } = setUp({ state: "late" });
      expect(await send(message)).toBeNull();
      expect(deps.reopen).toHaveBeenCalledOnce();
      expect(said).toEqual([ENGLISH.stillWaiting]);
    }
    const { deps, said, send } = setUp({ state: "late" });
    await send("How much is a wash?");
    expect(deps.reopen).toHaveBeenCalledOnce();
    expect(said).toEqual(["A wash is R120."]);
  });
});

describe("replyOption", () => {
  const chat: ChatContact = {
    channel: "whatsapp", visitor_name: null, visitor_email: null, whatsapp_name: null, whatsapp_phone: "27820000000",
    last_customer_message_at: "2026-12-27T08:00:00Z",
  };
  const hour = 60 * 60 * 1000;
  const asked = Date.parse(chat.last_customer_message_at);

  it("follows WhatsApp's 24 hours", () => {
    expect(replyOption(chat, asked + 23 * hour)).toMatchObject({ canReply: true, note: expect.stringContaining("28 Dec") });
    const closed = replyOption(chat, asked + 24 * hour);
    expect(closed.canReply).toBe(false);
    expect(closed.note).toContain("+27820000000");
    expect(replyOption({ ...chat, whatsapp_phone: null }, asked + 24 * hour).note).not.toContain("phone them");
  });

  it("needs an email address for website chats", () => {
    const web = { ...chat, channel: "web", whatsapp_phone: null };
    expect(replyOption(web).canReply).toBe(false);
    expect(replyOption({ ...web, visitor_email: "a@example.test" }, asked + 99 * hour)).toEqual({ canReply: true, note: null });
  });

  it("names a customer without a name", () => {
    expect(customerName(chat)).toBe("WhatsApp customer");
    expect(customerName({ ...chat, channel: "web" })).toBe("Visitor");
  });
});

it("knows which refusals are final", () => {
  expect([131047, 131026].every(isFinal)).toBe(true);
  expect(isFinal(190)).toBe(false); // An expired key: the message itself is fine.
  expect(isTemporary(400, 131056)).toBe(true);
  expect(isTemporary(503, undefined)).toBe(true);
  expect(isTemporary(401, 190)).toBe(false);
});

it("shows the source under an answer", () => {
  expect(wording.withSources("R120.", ["Prices"])).toBe("R120.\n\nSource: Prices");
  expect(wording.withSources("Hello")).toBe("Hello");
});
