import { describe, expect, it, vi } from "vitest";
import { undeliveredEmail } from "@/lib/email/templates";
import { problemBehind, WhatsAppError, WhatsAppRefusedError } from "@/lib/whatsapp/errors";
import { warnAboutUndelivered, type WarningDependencies } from "@/lib/whatsapp/warning";

/** Remembers warnings the way the database does, without the 6 hours running out. */
function setUp() {
  const warned = new Set<string>();
  const sendEmail = vi.fn<WarningDependencies["sendEmail"]>().mockResolvedValue();
  const deps: WarningDependencies = {
    claim: async (problem) => !warned.has(problem) && Boolean(warned.add(problem)),
    release: async (problem) => void warned.delete(problem),
    findOwnerEmail: vi.fn(async () => "thandi@example.test"),
    sendEmail,
    appUrl: "https://app.test",
  };
  return { deps, sendEmail };
}

describe("problemBehind", () => {
  it.each([0, 3, 10, 190, 200, 299, 368, 131005, 131031, 131042])("%s stops every reply", (code) =>
    expect(problemBehind(code)).toBe("account"));
  it.each([131026, 131030, 131047, 131056, 131062])("%s is about one customer", (code) =>
    expect(problemBehind(code)).toBe("customer"));
  it.each([130429, 131000, 300, null, undefined])("%s could be either", (code) =>
    expect(problemBehind(code)).toBe("unclear"));
});

it("a refusal keeps Meta's code, whichever kind it is", () => {
  expect(new WhatsAppError(10).code).toBe(10);
  expect(new WhatsAppRefusedError(131026)).toBeInstanceOf(WhatsAppError);
  expect(new WhatsAppError(10)).not.toBeInstanceOf(WhatsAppRefusedError);
});

describe("warnAboutUndelivered", () => {
  it("emails the owner a link to the chat", async () => {
    const { deps, sendEmail } = setUp();
    expect(await warnAboutUndelivered(deps, { conversationId: "chat-1", code: 10 })).toBe("sent");
    const [email] = sendEmail.mock.calls[0];
    expect(email.to).toBe("thandi@example.test");
    expect(email.subject).toBe("Your WhatsApp replies are not arriving");
    expect(email.text).toContain("https://app.test/dashboard/conversations/chat-1");
    expect(email.text).toContain("error code: 10");
  });

  it("sends one email when every reply fails, whoever it was for", async () => {
    const { deps, sendEmail } = setUp();
    await warnAboutUndelivered(deps, { conversationId: "chat-1", code: 10 });
    expect(await warnAboutUndelivered(deps, { conversationId: "chat-2", code: 190 })).toBe("skipped");
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("one customer who can't be reached does not hide that nobody can", async () => {
    const { deps, sendEmail } = setUp();
    await warnAboutUndelivered(deps, { conversationId: "chat-1", code: 131026 });
    expect(await warnAboutUndelivered(deps, { conversationId: "chat-2", code: 10 })).toBe("sent");
    expect(sendEmail).toHaveBeenCalledTimes(2);
  });

  it("tries again at the next failure when the email was not sent", async () => {
    const { deps, sendEmail } = setUp();
    sendEmail.mockRejectedValueOnce(new Error("Resend is down"));
    expect(await warnAboutUndelivered(deps, { conversationId: "chat-1", code: 10 })).toBe("email_failed");
    expect(await warnAboutUndelivered(deps, { conversationId: "chat-1", code: 10 })).toBe("sent");
  });

  it("a later warning is a new email, not a repeat that gets dropped", async () => {
    const [first, later] = [setUp(), setUp()];
    await warnAboutUndelivered(first.deps, { conversationId: "chat-1", code: 10 }, 1);
    await warnAboutUndelivered(later.deps, { conversationId: "chat-1", code: 10 }, 2);
    expect(first.sendEmail.mock.calls[0][0].idempotencyKey).not.toBe(later.sendEmail.mock.calls[0][0].idempotencyKey);
  });

  it("links to all chats when there is no chat yet, and leaves out a missing code", async () => {
    const { deps, sendEmail } = setUp();
    await warnAboutUndelivered(deps, { conversationId: null, code: undefined });
    const { text } = sendEmail.mock.calls[0][0];
    expect(text).toMatch(/dashboard\/conversations$/m);
    expect(text).not.toContain("error code");
  });
});

it("only says that everybody is affected when that is so", () => {
  const say = (problem: "account" | "customer" | "unclear") => undeliveredEmail({ problem, code: 1, link: "https://app.test" }).text;
  expect(say("account")).toContain("will probably keep failing");
  expect(say("customer")).toContain("one customer");
  expect(say("unclear")).not.toContain("keep failing");
});
