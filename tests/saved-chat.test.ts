import { describe, expect, it } from "vitest";
import { forgetChat, nextCheck, recallChat, rememberChat } from "@/lib/chat/saved-chat";
import { toHistory } from "@/lib/chat/transcript";
import { historyRequestSchema } from "@/lib/validation/chat";

const HOUR = 60 * 60_000;

function tab() {
  const items = new Map<string, string>();
  return () => ({
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  });
}
const blocked = () => { throw new Error("SecurityError"); };

describe("remembering a chat", () => {
  it("finds it again after a refresh, for that business only", () => {
    const store = tab();
    rememberChat("salon", "token-1", 0, store);
    expect(recallChat("salon", HOUR, store)).toBe("token-1");
    expect(recallChat("plumber", HOUR, store)).toBeNull();
  });

  it("forgets it after a day, or when the customer starts again", () => {
    const store = tab();
    rememberChat("salon", "token-1", 0, store);
    expect(recallChat("salon", 24 * HOUR, store)).toBeNull();
    forgetChat("salon", store);
    expect(recallChat("salon", 1, store)).toBeNull();
  });

  it("works as a new chat when the browser blocks storage or it holds nonsense", () => {
    expect(() => rememberChat("salon", "token-1", 0, blocked)).not.toThrow();
    expect(recallChat("salon", 0, blocked)).toBeNull();
    const store = tab();
    for (const nonsense of ["{", "null", "[]", '{"token":5,"savedAt":0}', '{"token":"t"}']) {
      store().setItem("customer-bot:chat:salon", nonsense);
      expect(recallChat("salon", 0, store)).toBeNull();
    }
  });
});

it("looks for a reply less often as time passes, and then stops", () => {
  expect(nextCheck(0)).toBe(15_000);
  expect(nextCheck(HOUR)).toBe(60_000);
  expect(nextCheck(2 * HOUR)).toBeNull();
});

describe("toHistory", () => {
  const message = (role: string, content: string, titles: string[] = [], used_calendar = false) =>
    ({ role, content, titles, used_calendar });

  it("shows who said what, with sources only under the bot's answers", () => {
    const { messages } = toHistory({ status: "open", hasContact: false, messages: [
      message("customer", "Open Monday?"),
      message("bot", "Yes.", ["Hours", "Hours"], true),
      message("owner", "See you then.", ["Hours"]),
    ] });
    expect(messages).toEqual([
      { from: "customer", text: "Open Monday?", sourceTitles: [] },
      { from: "bot", text: "Yes.", sourceTitles: ["Hours", "Calendar"] },
      { from: "team", text: "See you then.", sourceTitles: [] },
    ]);
  });

  it.each([
    ["escalated", false, { needsContact: true, isWaiting: false }],
    ["escalated", true, { needsContact: false, isWaiting: true }],
    ["closed", true, { needsContact: false, isWaiting: false }],
    ["open", false, { needsContact: false, isWaiting: false }],
  ])("a chat that is %s, with details %s", (status, hasContact, expected) =>
    expect(toHistory({ status, hasContact, messages: [] })).toMatchObject(expected));

  it("never passes on anything else, whatever the database returns", () => {
    const extra = { ...message("customer", "Hi"), id: "internal-id", visitor_email: "sipho@example.test" };
    const history = toHistory({ status: "open", hasContact: true, messages: [extra, message("system", "secret")] });
    expect(JSON.stringify(history)).not.toMatch(/internal-id|sipho|secret/);
  });
});

it.each([null, {}, { slug: "salon" }, { slug: "salon", token: "1" }, { slug: "../x", token: crypto.randomUUID() }])(
  "refuses a bad request %#", (body) => expect(historyRequestSchema.safeParse(body).success).toBe(false));
