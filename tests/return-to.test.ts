import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { returnPath } from "@/lib/auth/return-to";

const requestWith = (path?: string) =>
  new NextRequest("http://localhost:3000/auth/confirm", {
    headers: path ? { cookie: `return_to=${encodeURIComponent(path)}` } : {},
  });

describe("returnPath", () => {
  it("goes back to the question from the email", () => {
    const path = `/dashboard/questions/${crypto.randomUUID()}`;
    expect(returnPath(requestWith(path))).toBe(path);
  });

  it.each([undefined, "https://evil.test", "//evil.test", "/dashboard/../login", "/dashboard/\\evil.test", "/login"])(
    "ignores anything else: %s", (path) => {
      expect(returnPath(requestWith(path))).toBe("/dashboard");
    });
});
