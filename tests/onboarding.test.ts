import { describe, expect, it } from "vitest";
import { buildChecklist, canGoLive } from "@/lib/onboarding/checklist";
import { startOfMonth } from "@/lib/onboarding/month";

const empty = {
  description: null, hours: null, phone: null, email: null,
  google_review_url: null, bot_tested_at: null, is_live: false, setup_step: "collect",
};
const done = (business: object, itemsInUse = 0) =>
  buildChecklist({ business: { ...empty, ...business }, itemsInUse }).map((step) => step.isDone);

describe("buildChecklist", () => {
  it("starts with nothing done", () => expect(done({})).toEqual([false, false, false, false, false]));

  it("needs a description, hours and one way to make contact", () => {
    expect(done({ description: "Hair", hours: "9 to 5" })[1]).toBe(false);
    expect(done({ description: "Hair", hours: "9 to 5", phone: "011" })[1]).toBe(true);
    expect(done({ description: "Hair", hours: "9 to 5", email: "a@b.test" })[1]).toBe(true);
  });

  it("ticks each step from real data", () => {
    expect(done({ bot_tested_at: "2027-01-01", google_review_url: "https://g.page/r/x", is_live: true }, 1))
      .toEqual([true, false, true, true, true]);
  });

  it("says when set-up was started but not finished", () => {
    const hint = (setup_step: string) => buildChecklist({ business: { ...empty, setup_step }, itemsInUse: 0 })[0].hint;
    expect(hint("questions")).toContain("Carry on");
    expect(hint("collect")).not.toContain("Carry on");
  });

  it("only allows going live with something to answer from", () => {
    expect(canGoLive(0)).toBe(false);
    expect(canGoLive(1)).toBe(true);
  });
});

describe("startOfMonth", () => {
  it.each([
    ["2027-01-15T10:00:00Z", "2026-12-31T22:00:00.000Z"],
    ["2026-12-31T21:59:59Z", "2026-11-30T22:00:00.000Z"], // Still December in South Africa.
    ["2026-12-31T22:00:00Z", "2026-12-31T22:00:00.000Z"], // Already January there.
  ])("%s belongs to the month from %s", (now, start) => {
    expect(startOfMonth(new Date(now)).toISOString()).toBe(start);
  });
});
