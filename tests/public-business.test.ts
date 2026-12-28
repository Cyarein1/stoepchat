import { expect, it } from "vitest";
import { publicDetails } from "@/lib/chat/public-business";

it("never passes internal ids to customers' browsers", () => {
  const details = { name: "Salon", phone: "011", email: null, bot_greeting: "Hi" };
  const record = { ...details, id: "secret-id", owner_id: "secret-owner", is_live: true };
  expect(publicDetails(record)).toEqual(details);
});
