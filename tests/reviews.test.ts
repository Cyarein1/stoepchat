import { describe, expect, it, vi } from "vitest";
import type { OutgoingEmail } from "@/lib/email/send";
import { parseReviewLink } from "@/lib/reviews/link";
import { describeReviewStatus } from "@/lib/reviews/status";
import { sendReviewEmail, type ReviewDependencies, type ReviewRequest } from "@/lib/reviews/workflow";
import { businessSchema } from "@/lib/validation/business";
import { newCustomerJobSchema } from "@/lib/validation/job";

const NOW = Date.parse("2027-01-10T10:00:00Z");
const daysAgo = (days: number) => new Date(NOW - days * 24 * 3600 * 1000).toISOString();
const LINK = "https://g.page/r/Cabc123/review";

function setUp(overrides: Partial<ReviewRequest> = {}) {
  const row: ReviewRequest = {
    id: "req-1", optOutToken: "token-1", createdAt: daysAgo(0), sentAt: null, reminderSentAt: null,
    customer: { name: "Sipho", email: "sipho@example.test", hasConsent: true, hasOptedOut: false },
    business: { id: "biz-1", name: "Thandi's Hair Studio", phone: null, hours: null, email: null, googleReviewUrl: LINK },
    ...overrides,
  };
  const field = { request: "sentAt", reminder: "reminderSentAt" } as const;
  const deps = {
    appUrl: "https://app.example.test",
    load: vi.fn(async () => structuredClone(row)),
    claim: vi.fn(async (_id: string, kind: "request" | "reminder") => {
      if (row[field[kind]]) return false;
      row[field[kind]] = new Date(NOW).toISOString();
      return true;
    }),
    release: vi.fn(async (_id: string, kind: "request" | "reminder") => void (row[field[kind]] = null)),
    isWithinLimits: vi.fn(async () => true),
    sendEmail: vi.fn(async (email: OutgoingEmail) => void email),
  } satisfies ReviewDependencies;
  return { row, deps };
}

describe("the review request", () => {
  it("goes to a customer who agreed, with a working opt-out", async () => {
    const { deps } = setUp();
    expect(await sendReviewEmail(deps, "req-1", "request", NOW)).toBe("sent");
    const email = deps.sendEmail.mock.calls[0][0];
    expect(email.to).toBe("sipho@example.test");
    expect(email.text).toContain(LINK);
    expect(email.text).toContain("https://app.example.test/opt-out/token-1");
    expect(email.unsubscribeUrl).toBe("https://app.example.test/api/opt-out/token-1");
  });

  it.each([
    ["did not agree", { hasConsent: false, hasOptedOut: false }],
    ["opted out", { hasConsent: true, hasOptedOut: true }],
  ])("never goes to a customer who %s", async (_name, flags) => {
    for (const [kind, sentAt] of [["request", null], ["reminder", daysAgo(4)]] as const) {
      const { deps } = setUp({ sentAt, customer: { name: "S", email: "s@example.test", ...flags } });
      expect(await sendReviewEmail(deps, "req-1", kind, NOW)).toBe("not_allowed");
      expect(deps.sendEmail).not.toHaveBeenCalled();
    }
  });

  it("is sent once, even when the owner taps twice", async () => {
    const { deps } = setUp();
    const results = await Promise.all([1, 2].map(() => sendReviewEmail(deps, "req-1", "request", NOW)));
    expect(results.sort()).toEqual(["not_due", "sent"]);
    expect(deps.sendEmail).toHaveBeenCalledTimes(1);
  });

  it("can be tried again after a failure", async () => {
    const { deps } = setUp();
    deps.sendEmail.mockRejectedValueOnce(new Error("down"));
    expect(await sendReviewEmail(deps, "req-1", "request", NOW)).toBe("email_failed");
    expect(await sendReviewEmail(deps, "req-1", "request", NOW)).toBe("sent");
  });

  it("waits for a Google link, and for the daily limit", async () => {
    const { row, deps } = setUp();
    row.business.googleReviewUrl = null;
    expect(await sendReviewEmail(deps, "req-1", "request", NOW)).toBe("no_link");
    row.business.googleReviewUrl = LINK;
    deps.isWithinLimits.mockResolvedValueOnce(false);
    expect(await sendReviewEmail(deps, "req-1", "request", NOW)).toBe("limited");
    expect(row.sentAt).toBeNull();
    expect(await sendReviewEmail(deps, "req-1", "request", NOW)).toBe("sent");
  });

  it("checks the link again when sending, in case it was saved another way", async () => {
    const { row, deps } = setUp();
    row.business.googleReviewUrl = "https://evil.test/review";
    expect(await sendReviewEmail(deps, "req-1", "request", NOW)).toBe("no_link");
  });

  it("is dropped when it is a week late", async () => {
    expect(await sendReviewEmail(setUp({ createdAt: daysAgo(7) }).deps, "req-1", "request", NOW)).toBe("not_due");
  });
});

describe("the reminder", () => {
  it.each([[2.9, "not_due"], [3, "sent"], [13, "sent"], [14, "not_due"]])(
    "%s days after the request: %s", async (days, result) => {
      const { deps } = setUp({ sentAt: daysAgo(days) });
      expect(await sendReviewEmail(deps, "req-1", "reminder", NOW)).toBe(result);
    });

  it("is sent at most once, and never before a request", async () => {
    const { deps } = setUp({ sentAt: daysAgo(4) });
    expect(await sendReviewEmail(deps, "req-1", "reminder", NOW)).toBe("sent");
    expect(await sendReviewEmail(deps, "req-1", "reminder", NOW)).toBe("not_due");
    expect(await sendReviewEmail(setUp().deps, "req-1", "reminder", NOW)).toBe("not_due");
  });

  it("stops when the customer opts out after the request", async () => {
    const { row, deps } = setUp({ sentAt: daysAgo(4) });
    row.customer.hasOptedOut = true;
    expect(await sendReviewEmail(deps, "req-1", "reminder", NOW)).toBe("not_allowed");
  });
});

describe("no review gating", () => {
  it("sends every customer the same words", async () => {
    const texts = await Promise.all(["Happy", "Angry"].map(async (name) => {
      const { deps } = setUp({ customer: { name, email: "c@example.test", hasConsent: true, hasOptedOut: false } });
      await sendReviewEmail(deps, "req-1", "request", NOW);
      return deps.sendEmail.mock.calls[0][0].text.replace(name, "NAME");
    }));
    expect(texts[0]).toBe(texts[1]);
    expect(texts[0]).toContain("good or bad");
  });
});

describe("parseReviewLink", () => {
  it.each([
    LINK, "g.page/r/Cabc123/review", "https://maps.app.goo.gl/AbC123", "https://share.google/abc",
    "https://search.google.com/local/writereview?placeid=ChIJ123", "https://www.google.com/maps/place/Salon",
    "https://www.google.co.za/maps/place/Salon", " https://g.page/r/Cabc123/review ",
  ])("accepts %s", (link) => expect(parseReviewLink(link)).toMatch(/^https:\/\//));

  it.each([
    null, "", "my link", "http://g.page/r/x", "javascript:alert(1)", "https://evil.test", "https://g.page.evil.test/r/x",
    "https://google.com.evil.test/maps", "https://www.google.com/url?q=https://evil.test", "https://g.page@evil.test/r/x",
    "https://user@g.page/r/x", "https://www.google.com/", "https://g.page", "https://www.google.com/mapsevil",
  ])("refuses %s", (link) => expect(parseReviewLink(link)).toBeNull());

  it("is optional in settings, but must be right when given", () => {
    const form = { name: "Salon", description: "", hours: "", phone: "", email: "", escalation_email: "", bot_greeting: "" };
    expect(businessSchema.parse({ ...form, google_review_url: "g.page/r/x/review" }).google_review_url).toBe("https://g.page/r/x/review");
    expect(businessSchema.safeParse({ ...form, google_review_url: "https://evil.test" }).success).toBe(false);
  });
});

describe("what the owner sees", () => {
  const sent = { created_at: daysAgo(4), sent_at: daysAgo(4), reminder_sent_at: null };
  const unsent = { created_at: daysAgo(1), sent_at: null, reminder_sent_at: null };
  it.each([
    [sent, false, LINK, "Request sent"],
    [{ ...sent, reminder_sent_at: daysAgo(1) }, false, LINK, "Request and reminder sent"],
    [sent, true, LINK, "Request sent, then opted out"],
    [null, true, LINK, "Customer opted out"],
    [null, false, LINK, "No request: customer didn't agree"],
    [unsent, false, null, "Waiting for your Google link"],
    [unsent, false, LINK, "Sending soon"],
    [{ ...unsent, created_at: daysAgo(8) }, false, LINK, "Not sent in time"],
  ])("%#: %s", (request, hasOptedOut, googleReviewUrl, expected) => {
    expect(describeReviewStatus({ request, hasOptedOut, googleReviewUrl }, NOW)).toBe(expected);
  });

  it("treats consent as given only when the box is ticked", () => {
    const form = { name: "Sipho", email: "S@Example.test", description: "Cut" };
    expect(newCustomerJobSchema.parse({ ...form, consent: "on" })).toMatchObject({ consent: true, email: "s@example.test" });
    expect(newCustomerJobSchema.parse({ ...form, consent: "" }).consent).toBe(false);
  });
});
