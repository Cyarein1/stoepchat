import { describe, expect, it } from "vitest";
import { deleteAccount, type DeleteDependencies } from "@/lib/accounts/delete-account";
import { isOperatorEmail } from "@/lib/auth/operator-email";
import { signInOutcome } from "@/lib/auth/sign-in-outcome";
import { hasAgreed, TERMS_VERSION } from "@/lib/terms";
import { deleteAccountSchema, invitationSchema, newBusinessSchema } from "@/lib/validation/account";
import { parseForm } from "@/lib/validation/form";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe("starting a business", () => {
  it("needs a name and the ticked terms", () => {
    expect(parseForm(newBusinessSchema, form({ name: "Salon", agree: "on" }))).toMatchObject({ data: { name: "Salon" } });
  });
  it.each<Record<string, string>>([{ name: "Salon" }, { name: "Salon", agree: "no" }, { name: "Salon", agree: "" }])("refuses %o, and keeps the name", (values) => {
    expect(parseForm(newBusinessSchema, form(values))).toMatchObject({
      state: { fieldErrors: { agree: ["Please read the terms and tick the box."] }, values: { name: "Salon" } },
    });
  });
  it("asks again when the terms changed, or were never accepted", () => {
    expect(hasAgreed({ terms_version: TERMS_VERSION })).toBe(true);
    expect(hasAgreed({ terms_version: "2020-01-01" })).toBe(false);
    expect(hasAgreed({ terms_version: null })).toBe(false);
  });
});

it("stores an invitation the way the database looks for it", () => {
  expect(invitationSchema.parse({ email: " Thandi@Example.test " }).email).toBe("thandi@example.test");
  expect(invitationSchema.safeParse({ email: "thandi" }).success).toBe(false);
});

describe("who runs the app", () => {
  const user = { email: "Me@example.test", email_confirmed_at: "2026-01-01" };
  it("is the person with the confirmed address in the settings", () => {
    expect(isOperatorEmail(user, "me@example.test")).toBe(true);
  });
  it.each([
    ["another address", user, "you@example.test"],
    ["no setting", user, undefined],
    ["an address that is not confirmed", { ...user, email_confirmed_at: null }, "me@example.test"],
    ["no address", { email_confirmed_at: "2026-01-01" }, "me@example.test"],
    ["nobody signed in", null, "me@example.test"],
  ])("is nobody with %s", (_name, who, setting) => expect(isOperatorEmail(who, setting)).toBe(false));
});

describe("asking for a sign-in link", () => {
  it.each([
    ["a real account", null],
    ["a stranger", { code: "otp_disabled", message: "Signups not allowed for otp" }],
    ["a real account that asks twice", { code: "over_email_send_rate_limit", message: "For security purposes, you can only request this after 42 seconds." }],
  ])("looks the same for %s", (_name, error) => expect(signInOutcome(error)).toBe("sent"));
  it.each([
    ["the app sent too many emails", { code: "over_email_send_rate_limit", message: "email rate limit exceeded" }],
    ["the email service is down", { code: "unexpected_failure", message: "Error sending magic link email" }],
    ["an error without a code", {}],
  ])("is honest when %s", (_name, error) => expect(signInOutcome(error)).toBe("failed"));
});

describe("deleting an account", () => {
  function setUp(overrides: Partial<DeleteDependencies> = {}) {
    const done: string[] = [];
    const pages = [["a/1.pdf", "a/2.jpg"], ["a/3.txt"]];
    const deps: DeleteDependencies = {
      findBusinessIds: async () => ["a"],
      listFiles: async () => pages[0] ?? [],
      removeFiles: async (paths) => void (pages.shift(), done.push(`remove ${paths.join(" ")}`)),
      removeInvitation: async () => void done.push("invitation"),
      deleteUser: async () => void done.push("user"),
      ...overrides,
    };
    return { deps, done };
  }

  it("removes every page of files first, and the account last", async () => {
    const { deps, done } = setUp();
    await deleteAccount(deps);
    expect(done).toEqual(["remove a/1.pdf a/2.jpg", "remove a/3.txt", "invitation", "user"]);
  });
  it("works for somebody who never started a business", async () => {
    const { deps, done } = setUp({ findBusinessIds: async () => [] });
    await deleteAccount(deps);
    expect(done).toEqual(["invitation", "user"]);
  });
  it("keeps the account when the files cannot be removed, so the owner can try again", async () => {
    const { deps, done } = setUp({ removeFiles: async () => { throw new Error("storage is down"); } });
    await expect(deleteAccount(deps)).rejects.toThrow("storage is down");
    expect(done).toEqual([]);
  });
  it("gives up when files stay there, instead of going on for ever", async () => {
    const { deps, done } = setUp({ removeFiles: async () => {} });
    await expect(deleteAccount(deps)).rejects.toThrow();
    expect(done).toEqual([]);
  });
  it.each(["delete", " DELETE "])("accepts %j", (confirm) => expect(deleteAccountSchema.safeParse({ confirm }).success).toBe(true));
  it.each(["", "yes", "delete it"])("refuses %j", (confirm) => expect(deleteAccountSchema.safeParse({ confirm }).success).toBe(false));
});
