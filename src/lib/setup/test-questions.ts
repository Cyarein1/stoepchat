import type { FactTopic } from "./load-topics";

const always = "Do you sell gift vouchers?";
const byTopic: Record<string, string> = {
  hours: "Are you open on Saturdays?", location: "Where are you?", booking: "How do I book?",
  payment: "How can I pay?", refunds: "What if I'm not happy?", contact: "What is your phone number?",
};

/**
 * Questions from the owner's own facts, so the test shows their business. The
 * last one is usually not covered, to show that the bot doesn't guess.
 */
export function testQuestions(topics: Pick<FactTopic, "id" | "facts">[]): string[] {
  const filled = topics.filter(({ facts }) => facts.length > 0);
  if (filled.length === 0) return ["How much do you charge?", byTopic.hours, byTopic.location, always];

  const prices = filled.find(({ id }) => id === "prices")?.facts ?? [];
  const items = prices.filter(({ name, value }) => /\d/.test(value) && name.length <= 60).slice(0, 2)
    .map(({ name }) => `What does “${name}” cost?`);
  // "refunds" always goes to the owner. That is worth seeing, but only once.
  const others = filled.flatMap(({ id }) => byTopic[id] ?? []);
  return [...items, ...others].slice(0, 5).concat(always);
}
