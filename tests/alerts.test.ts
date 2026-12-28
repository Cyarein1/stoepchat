import { afterEach, describe, expect, it, vi } from "vitest";
import { alert, type AlertDependencies } from "@/lib/alerts/alert";
import { logError } from "@/lib/alerts/log-error";

const NOW = Date.UTC(2026, 11, 28, 10, 0);

function setUp(overrides: Partial<AlertDependencies> = {}) {
  const sendEmail = vi.fn<AlertDependencies["sendEmail"]>(async () => {});
  return { sendEmail, deps: { claim: async () => true, sendEmail, to: "me@example.test", ...overrides } satisfies AlertDependencies };
}

describe("emailing whoever runs the app", () => {
  it("says what broke, when, and where to look", async () => {
    const { deps, sendEmail } = setUp();
    expect(await alert(deps, "chat_answer_failed", { status: 429, code: "project_spend_limit_exceeded" }, NOW)).toBe("sent");
    const email = sendEmail.mock.calls[0][0];
    expect(email.to).toBe("me@example.test");
    expect(email.text).toContain("project_spend_limit_exceeded, 429");
    expect(email.text).toMatch(/28 December 2026.*12:00/);
  });

  it("only passes on codes, never messages, businesses or anything else", async () => {
    const { deps, sendEmail } = setUp();
    await alert(deps, "chat_failed", { business: "salon-id", message: "Sipho said: my ID is 800101", code: { secret: "x" } }, NOW);
    expect(JSON.stringify(sendEmail.mock.calls[0][0])).not.toMatch(/salon-id|Sipho|secret/);
  });

  it("stays quiet when it already sent one, or when nobody asked for these emails", async () => {
    const claimed = setUp({ claim: async () => false });
    expect(await alert(claimed.deps, "chat_failed", undefined, NOW)).toBe("skipped");
    const claim = vi.fn(async () => true);
    const nobody = setUp({ to: undefined, claim });
    expect(await alert(nobody.deps, "chat_failed", undefined, NOW)).toBe("skipped");
    expect(claimed.sendEmail).not.toHaveBeenCalled();
    expect(claim).not.toHaveBeenCalled();
  });

  it("counts every page that crashes apart", async () => {
    const claim = vi.fn(async () => true);
    const { deps, sendEmail } = setUp({ claim });
    await alert(deps, "uncaught_error", { routePath: "/terms (render)", digest: "" }, NOW);
    expect(claim).toHaveBeenCalledWith("uncaught_error:/terms (render)");
    expect(sendEmail.mock.calls[0][0].text).toContain("Code: /terms (render)");
  });

  it("still emails when the database is down, once per 6 hours", async () => {
    const { deps, sendEmail } = setUp({ claim: async () => { throw new Error("no database"); } });
    for (const minutes of [0, 5, 360]) await alert(deps, "chat_failed", "x", NOW + minutes * 60_000);
    const keys = sendEmail.mock.calls.map(([email]) => email.idempotencyKey);
    expect(keys[0]).toBe(keys[1]); // Resend delivers these two as one.
    expect(keys[2]).not.toBe(keys[0]);
  });
});

describe("logError", () => {
  afterEach(() => vi.restoreAllMocks());
  it("always writes to the log, also outside a request", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    logError("something_failed", { code: "23505" });
    expect(log).toHaveBeenCalledWith("something_failed", { code: "23505" });
  });
});
