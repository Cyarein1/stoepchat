import { describe, expect, it } from "vitest";
import { operatorDetails } from "@/lib/operator";

// The privacy page is useless if people can't see who to ask.
describe("who runs the app", () => {
  it("shows a name and the address from the settings", () => {
    const operator = operatorDetails("me@example.test", true);
    expect(operator.name).not.toBe("");
    expect(operator.email).toBe("me@example.test");
  });

  it("refuses to publish without an address", () => {
    expect(() => operatorDetails(undefined, true)).toThrow("OPERATOR_EMAIL");
  });

  it("still runs on a developer's computer without one", () => {
    expect(operatorDetails(undefined, false).email).toContain("example.test");
  });
});
