import { describe, expect, it, vi } from "vitest";
import { answerQuestion } from "@/lib/ai/answer";
import { findEscalationTrigger } from "@/lib/escalation/rules";

describe("findEscalationTrigger", () => {
  it.each([
    // refund
    "I want a refund", "What is your refund policy?", "can i get my money back", "REFUND ME NOW",
    // discount and price exception
    "Do you give student discounts?", "can you do it for less?", "Can you make it for R200?",
    "is the price negotiable", "any chance of a better price", "can you knock R50 off",
    // cancel
    "I need to cancel", "How do cancellations work?", "please cancel my appointment",
    // booking change
    "Can I reschedule?", "can I move my appointment to Friday", "I'd like to change my booking",
    "change the time of my appointment", "can we push my booking back", "postpone to next week",
    // payment problem
    "I was charged twice", "you overcharged me", "my payment didn't go through", "card was declined",
    "the EFT is not reflecting", "I already paid", "there's a problem with my invoice",
    // the same meaning without the usual words (found by the evaluation)
    "I can't make it on Friday anymore, can I come Monday instead?", "sorry I won't be able to come tomorrow, can't make it",
    "I'm running late", "Can I pay it off over three months?", "can I pay in instalments", "Can I pay you next month?",
  ])("sends money and booking changes to a person: %s", (question) => {
    expect(findEscalationTrigger(question)).toBe("money");
  });

  it.each([
    "I want to complain", "This is the worst service ever", "I'm really unhappy with my hair",
    "I am not happy", "I’m not very happy", "you ruined my hair", "what a rip-off", "Your staff were so rude",
    "I'll post this on HelloPeter", "nobody came to fix my geyser", "I'm still waiting for the plumber",
    // calm complaints about finished work (found by the evaluation)
    "You fixed my brakes and they are still making the same noise", "My car is worse than before",
    "There is a new scratch on my door since you had my car", "The leak is back", "the tap is still leaking",
    "After you did my hair I got a rash", "You didn't fix the geyser", "it still doesn't work",
  ])("sends unhappy customers to a person: %s", (question) => {
    expect(findEscalationTrigger(question)).toBe("complaint");
  });

  it.each([
    "Can I speak to a person?", "let me talk to someone", "I want to speak to the manager",
    "I want a real person", "human please", "Please call me", "can i chat with the owner",
  ])("respects a request for a person: %s", (question) => {
    expect(findEscalationTrigger(question)).toBe("person");
  });

  it("treats an angry refund request as a complaint, the more urgent of the two", () => {
    expect(findEscalationTrigger("Terrible service, I want a refund")).toBe("complaint");
  });

  it.each([
    "How much is a gents cut?", "What are your prices?", "Are you open on Saturday?", "Where are you?",
    "How do I make a booking?", "What time do you close?", "Do you treat damaged hair?", "Can I pay by card?",
    "Do you sell gift vouchers?", "How do I change my hair colour?", "Do you work with children?",
    "What is the best shampoo for braids?", "Can I bring a person with me?", "How can I contact you?",
    "Is there a good time to come?", "Do you do home visits?",
    "Can you fix a leaking tap?", "Do you repair scratches?", "Are you still open?", "Is the winter special still available?",
    "Can you make my hair smell nice after washing?", "Do you fix cracked screens?", "Can I come on Monday?",
    "My engine is making a noise, how much is a diagnostic?", "Can I pay by card when I collect?",
  ])("lets the bot try an ordinary question: %s", (question) => {
    expect(findEscalationTrigger(question)).toBeNull();
  });
});

describe("answerQuestion with a sensitive question", () => {
  it.each([
    ["I want a refund", "money"],
    ["You ruined my hair", "complaint"],
    ["Can I speak to a person?", "person"],
  ])("hands over '%s' without searching or calling the model", async (question, reason) => {
    const retrieve = vi.fn();
    const generate = vi.fn();
    const translate = vi.fn();
    const reply = await answerQuestion({ businessName: "Salon", question }, { retrieve, generate, translate, connect: vi.fn(), sort: vi.fn() });
    expect(reply).toEqual({ kind: "handover", reason });
    expect(retrieve).not.toHaveBeenCalled();
    expect(generate).not.toHaveBeenCalled();
    expect(translate).not.toHaveBeenCalled();
  });
});
