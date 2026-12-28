/**
 * Everything customers ask about, in the order the owner checks it.
 * "ask" is the question when nothing we read covers a topic, and "answerName" is the
 * label its answer gets.
 */
export const topics = [
  { id: "about", title: "About us" },
  { id: "services", answerName: "What we do", title: "Services", ask: "What do you do or sell?",
    placeholder: "Cuts, colour, braids and treatments. We do not do nails." },
  { id: "prices", answerName: "Prices", title: "Prices", ask: "What are your prices?",
    placeholder: "Gents cut R120. Ladies cut R250. Braids from R450, depending on length." },
  { id: "hours", title: "Opening hours", ask: "When are you open?" },
  { id: "location", answerName: "Where we are", title: "Where to find us", ask: "Where are you, or which areas do you serve?",
    placeholder: "12 Vilakazi Street, Soweto. Parking behind the building." },
  { id: "contact", answerName: "How to contact us", title: "Contact details", ask: "How should customers contact you?",
    placeholder: "Phone 011 555 0100, or email hello@example.co.za" },
  { id: "booking", answerName: "How to book or order", title: "Bookings", ask: "How do customers book or order?",
    placeholder: "Call us at least one day ahead. Walk-ins are welcome if we have space." },
  { id: "payment", answerName: "Ways to pay", title: "Payment", ask: "How can customers pay?",
    placeholder: "Card, cash or EFT. We ask for a 50% deposit on braids." },
  { id: "refunds", answerName: "If you are unhappy", title: "Refunds and complaints", ask: "What do you do if a customer is unhappy?",
    placeholder: "Tell us within 7 days and we will fix it for free." },
  { id: "policies", title: "Rules and guarantees" },
  { id: "other", title: "Other information" },
] as const satisfies { id: string; title: string; ask?: string; answerName?: string; placeholder?: string }[];

export type Topic = (typeof topics)[number]["id"];
export const topicIds = topics.map(({ id }) => id) as [Topic, ...Topic[]];
export const isTopic = (value: unknown): value is Topic => topicIds.includes(value as Topic);
export const findTopic = (id: string | null) =>
  topics.find((topic) => topic.id === id) as { id: Topic; title: string; ask?: string; answerName?: string; placeholder?: string } | undefined;
export const topicTitle = (id: string) => findTopic(id)?.title ?? "Other information";
