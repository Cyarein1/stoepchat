import { describe, expect, it, vi } from "vitest";
import { EmailRefusedError } from "@/lib/email/errors";
import { WhatsAppRefusedError } from "@/lib/whatsapp/errors";
import { customerReplyEmail, expiredEmail, ownerNotificationEmail } from "@/lib/email/templates";
import {
  EXPIRES_AFTER, expireEscalation, expiresAfter, notifyOwner, rejectEscalation, sendOwnerReply, STOP_RETRYING_AFTER,
  type Escalation, type NotifyDependencies, type StatusChange, type WorkflowDependencies,
} from "@/lib/escalation/workflow";

const SUGGESTION = "Please bring your slip within 7 days.";

/** A tiny in-memory database holding one escalation. */
function setUp(overrides: Partial<Escalation> = {}) {
  const row: Escalation & StatusChange = {
    id: "esc-1", conversationId: "conv-1", status: "pending", reason: "money",
    question: "Can I get a refund?", createdAt: "2026-12-26T08:00:00Z", questionEnglish: null, suggestedReply: SUGGESTION, suggestedReplyEnglish: null,
    waitingSince: "2026-12-26T08:00:00Z",
    customer: { channel: "email", name: "Sipho", email: "sipho@example.test" },
    business: {
      id: "biz-1", ownerId: "owner-1", name: "Thandi's Hair Studio", phone: "011 555 0100",
      hours: "Tuesday to Saturday", email: "salon@example.test", escalationEmail: null,
    },
    ...overrides,
  };
  const deps = {
    sendEmail: vi.fn<WorkflowDependencies["sendEmail"]>().mockResolvedValue(),
    sendWhatsApp: vi.fn<WorkflowDependencies["sendWhatsApp"]>().mockResolvedValue("wamid.reply"),
    store: {
      load: vi.fn(async (id: string) => (id === row.id ? { ...row } : null)),
      changeStatus: vi.fn(async (_id: string, from: string, change: StatusChange) => {
        if (row.status !== from) return false;
        Object.assign(row, change);
        return true;
      }),
      addOwnerMessage: vi.fn(async () => {}),
      closeConversationIfDone: vi.fn(async () => {}),
      hasOtherExpired: vi.fn(async () => false),
    },
  };
  return { row, deps };
}

describe("sendOwnerReply", () => {
  it("emails an approved suggestion and adds it to the conversation", async () => {
    const { row, deps } = setUp();
    expect(await sendOwnerReply(deps, "esc-1", SUGGESTION)).toBe("sent");
    expect(row).toMatchObject({ status: "approved", final_reply: SUGGESTION });
    expect(deps.sendEmail.mock.calls[0][0]).toMatchObject({
      to: "sipho@example.test", replyTo: "salon@example.test",
      subject: "Thandi's Hair Studio replied to your question",
    });
    expect(deps.sendEmail.mock.calls[0][0].text).toContain(SUGGESTION);
    expect(deps.store.addOwnerMessage).toHaveBeenCalledWith(expect.anything(), SUGGESTION, null);
  });

  it("records a changed reply as edited", async () => {
    const { row, deps } = setUp();
    await sendOwnerReply(deps, "esc-1", "Come in and we will sort it out.");
    expect(row).toMatchObject({ status: "edited", final_reply: "Come in and we will sort it out." });
  });

  it("sends one email when the owner taps twice", async () => {
    const { deps } = setUp();
    const results = await Promise.all([
      sendOwnerReply(deps, "esc-1", SUGGESTION), sendOwnerReply(deps, "esc-1", SUGGESTION),
    ]);
    expect(results.sort()).toEqual(["already_handled", "sent"]);
    expect(deps.sendEmail).toHaveBeenCalledTimes(1);
  });

  it("puts the question back in the queue when the email fails", async () => {
    const { row, deps } = setUp();
    deps.sendEmail.mockRejectedValueOnce(new Error("down"));
    expect(await sendOwnerReply(deps, "esc-1", SUGGESTION)).toBe("email_failed");
    expect(row).toMatchObject({ status: "pending", final_reply: null, resolved_at: null });
    expect(deps.store.addOwnerMessage).not.toHaveBeenCalled();
    expect(await sendOwnerReply(deps, "esc-1", SUGGESTION)).toBe("sent");
  });

  it("never emails a customer who has not agreed to be contacted", async () => {
    const { row, deps } = setUp({ customer: null });
    expect(await sendOwnerReply(deps, "esc-1", SUGGESTION)).toBe("no_contact");
    expect(row.status).toBe("pending");
    expect(deps.sendEmail).not.toHaveBeenCalled();
  });

  it("can still answer an expired question, but not a finished one", async () => {
    expect(await sendOwnerReply(setUp({ status: "expired" }).deps, "esc-1", "Hi")).toBe("sent");
    for (const status of ["approved", "edited", "rejected"] as const) {
      expect(await sendOwnerReply(setUp({ status }).deps, "esc-1", "Hi")).toBe("already_handled");
    }
    expect(await sendOwnerReply(setUp().deps, "someone-elses", "Hi")).toBe("not_found");
  });
});

describe("on WhatsApp", () => {
  const asked = "2026-12-26T08:00:00Z";
  const hoursLater = (hours: number) => Date.parse(asked) + hours * 60 * 60 * 1000;
  const to = { phoneNumberId: "1", userId: "ZA.1", phone: null };
  const whatsApp = (overrides: Partial<Escalation> = {}) => setUp({
    customer: { channel: "whatsapp", to, questionId: "wamid.question", lastMessageAt: asked }, ...overrides,
  });

  it("replies in the same chat, quoting the question, and sends no email", async () => {
    const { row, deps } = whatsApp();
    expect(await sendOwnerReply(deps, "esc-1", SUGGESTION, hoursLater(2))).toBe("sent");
    expect(deps.sendWhatsApp).toHaveBeenCalledExactlyOnceWith(to, SUGGESTION, "wamid.question");
    expect(deps.store.addOwnerMessage).toHaveBeenCalledWith(expect.anything(), SUGGESTION, "wamid.reply");
    expect(deps.sendEmail).not.toHaveBeenCalled();
    expect(row.status).toBe("approved");
  });

  it("does not try after WhatsApp's 24 hours", async () => {
    const { row, deps } = whatsApp();
    expect(await sendOwnerReply(deps, "esc-1", "Hi", hoursLater(24))).toBe("window_closed");
    expect(deps.sendWhatsApp).not.toHaveBeenCalled();
    expect(row.status).toBe("pending");
  });

  it.each([
    [new WhatsAppRefusedError(131047), "window_closed"],
    [new WhatsAppRefusedError(131026), "whatsapp_failed"],
    [new Error("down"), "whatsapp_failed"],
  ])("keeps the question in the queue when Meta says no: %s", async (error, result) => {
    const { row, deps } = whatsApp();
    deps.sendWhatsApp.mockRejectedValueOnce(error);
    expect(await sendOwnerReply(deps, "esc-1", "Hi", hoursLater(1))).toBe(result);
    expect(row).toMatchObject({ status: "pending", final_reply: null });
    expect(deps.store.addOwnerMessage).not.toHaveBeenCalled();
  });

  it("tells the customer we are late while we still can", async () => {
    expect(expiresAfter("whatsapp")).toBeLessThan(24 * 60 * 60 * 1000);
    expect(expiresAfter("web")).toBe(EXPIRES_AFTER);
    const { row, deps } = whatsApp();
    expect(await expireEscalation(deps, "esc-1", hoursLater(23.2))).toBe("expired");
    expect(deps.sendWhatsApp.mock.calls[0][1]).toContain("send any message here");
    expect(row.status).toBe("expired");
  });

  it("stays quiet when it is too late to tell them, and does not retry a refusal", async () => {
    const late = whatsApp();
    expect(await expireEscalation(late.deps, "esc-1", hoursLater(25))).toBe("expired_not_told");
    expect(late.deps.sendWhatsApp).not.toHaveBeenCalled();
    const refused = whatsApp();
    refused.deps.sendWhatsApp.mockRejectedValueOnce(new WhatsAppRefusedError(131026));
    expect(await expireEscalation(refused.deps, "esc-1", hoursLater(23.2))).toBe("expired_not_told");
  });
});

describe("rejectEscalation", () => {
  it("closes the question without emailing the customer", async () => {
    const { row, deps } = setUp();
    expect(await rejectEscalation(deps, "esc-1")).toBe("rejected");
    expect(row.status).toBe("rejected");
    expect(deps.sendEmail).not.toHaveBeenCalled();
    expect(await rejectEscalation(deps, "esc-1")).toBe("already_handled");
  });
});

describe("expireEscalation", () => {
  it("tells the customer the team will be in touch", async () => {
    const { row, deps } = setUp();
    expect(await expireEscalation(deps, "esc-1")).toBe("expired");
    expect(row.status).toBe("expired");
    expect(deps.sendEmail.mock.calls[0][0].text).toContain(
      "The team will contact you during business hours.",
    );
  });

  it("does nothing if the owner answered first", async () => {
    const { deps } = setUp({ status: "approved" });
    expect(await expireEscalation(deps, "esc-1")).toBe("skipped");
    expect(deps.sendEmail).not.toHaveBeenCalled();
  });

  it("tries again next time when the email fails", async () => {
    const { row, deps } = setUp();
    deps.sendEmail.mockRejectedValueOnce(new Error("down"));
    const now = Date.parse(row.waitingSince) + EXPIRES_AFTER;
    expect(await expireEscalation(deps, "esc-1", now)).toBe("email_failed");
    expect(row.status).toBe("pending");
    expect(await expireEscalation(deps, "esc-1", now)).toBe("expired");
  });

  it("does not try again when the address is refused, and the owner can still answer", async () => {
    const { row, deps } = setUp();
    deps.sendEmail.mockRejectedValueOnce(new EmailRefusedError("refused"));
    const now = Date.parse(row.waitingSince) + EXPIRES_AFTER;
    expect(await expireEscalation(deps, "esc-1", now)).toBe("expired_not_told");
    expect(row.status).toBe("expired");
    expect(await expireEscalation(deps, "esc-1", now)).toBe("skipped");
    expect(deps.sendEmail).toHaveBeenCalledOnce();
    expect(await sendOwnerReply(deps, "esc-1", "Hi")).toBe("sent");
  });

  it("gives up after a day of failed tries", async () => {
    const { row, deps } = setUp();
    deps.sendEmail.mockRejectedValue(new Error("down"));
    const created = Date.parse(row.waitingSince);
    expect(await expireEscalation(deps, "esc-1", created + STOP_RETRYING_AFTER - 1)).toBe("email_failed");
    expect(await expireEscalation(deps, "esc-1", created + STOP_RETRYING_AFTER)).toBe("expired_not_told");
    expect(row.status).toBe("expired");
  });

  it("sends one email per chat, however many questions expired", async () => {
    const { row, deps } = setUp();
    deps.store.hasOtherExpired.mockResolvedValue(true);
    expect(await expireEscalation(deps, "esc-1")).toBe("expired");
    expect(row.status).toBe("expired");
    expect(deps.sendEmail).not.toHaveBeenCalled();
  });

  it("expires quietly when there is nobody to tell", async () => {
    const { row, deps } = setUp({ customer: null });
    expect(await expireEscalation(deps, "esc-1")).toBe("expired");
    expect(row.status).toBe("expired");
    expect(deps.sendEmail).not.toHaveBeenCalled();
  });
});

describe("notifyOwner", () => {
  function notifySetUp(overrides: Partial<Escalation> = {}) {
    const { row, deps } = setUp(overrides);
    let isNotified = false;
    const notify = {
      sendEmail: deps.sendEmail,
      appUrl: "https://app.example.test",
      claimNotification: async () => (isNotified ? false : (isNotified = true)),
      releaseNotification: async () => void (isNotified = false),
      isWorthAnEmail: vi.fn(async () => true),
      ownerSignInEmail: async () => "thandi@example.test",
    } satisfies NotifyDependencies;
    return { row, notify, sendEmail: deps.sendEmail };
  }

  it("sends one email with the reason, question and link", async () => {
    const { row, notify, sendEmail } = notifySetUp();
    expect(await notifyOwner(notify, row)).toBe("sent");
    expect(await notifyOwner(notify, row)).toBe("skipped");
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendEmail.mock.calls[0][0].to).toBe("thandi@example.test");
    for (const part of ["About money", "Can I get a refund?", "https://app.example.test/dashboard/questions/esc-1"]) {
      expect(sendEmail.mock.calls[0][0].text).toContain(part);
    }
  });

  it("uses the address the owner chose for this", async () => {
    const { row, notify, sendEmail } = notifySetUp();
    row.business.escalationEmail = "front-desk@example.test";
    await notifyOwner(notify, row);
    expect(sendEmail.mock.calls[0][0].to).toBe("front-desk@example.test");
  });

  it("can be tried again after a failure", async () => {
    const { row, notify, sendEmail } = notifySetUp();
    sendEmail.mockRejectedValueOnce(new Error("down"));
    expect(await notifyOwner(notify, row)).toBe("email_failed");
    expect(await notifyOwner(notify, row)).toBe("sent");
  });

  it("can be tried again when the check before sending fails", async () => {
    const { row, notify } = notifySetUp();
    notify.isWorthAnEmail.mockRejectedValueOnce(new Error("database down"));
    expect(await notifyOwner(notify, row)).toBe("email_failed");
    expect(await notifyOwner(notify, row)).toBe("sent");
  });

  it("does not email again about a chat the owner already knows of", async () => {
    const { row, notify, sendEmail } = notifySetUp();
    notify.isWorthAnEmail.mockResolvedValue(false);
    expect(await notifyOwner(notify, row)).toBe("skipped");
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe("email templates", () => {
  const business = { name: "A\nBcc: x@y.test", phone: null, hours: null, email: null };

  it("shows customer text as text, never as HTML", () => {
    const { html } = ownerNotificationEmail({
      reason: "Money", question: '<img src=x onerror="alert(1)">', questionEnglish: null, link: "https://app.example.test/?a=1&b=2",
    });
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
    expect(html).toContain("a=1&amp;b=2");
  });

  it("keeps subjects on one line, so nobody can add email headers", () => {
    const email = customerReplyEmail({ business, customerName: "S", question: "q", reply: "r" });
    expect(email.subject).not.toMatch(/[\r\n]/);
  });

  it("warns the customer when a reply would reach nobody", () => {
    const send = (email: string | null) =>
      customerReplyEmail({ business: { ...business, email }, customerName: "S", question: "q", reply: "r" }).text;
    expect(send(null)).toContain("Please don't reply to this email");
    expect(send("salon@example.test")).not.toContain("Please don't reply");
  });

  it("does not repeat an unread question in the expiry email", () => {
    const email = expiredEmail({ business, customerName: "Sipho" });
    expect(email.text).not.toContain("You asked");
  });
});
