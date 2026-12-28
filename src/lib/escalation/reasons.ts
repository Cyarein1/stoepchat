import type { HandoverReason } from "@/lib/ai/answer-schema";

/** Why a question reached the owner. Stored as text in escalations.reason. */
const labels: Record<HandoverReason, string> = {
  complaint: "The customer sounds unhappy",
  money: "About money or changing a booking",
  person: "The customer asked for a person",
  lost_item: "The customer left or lost something",
  no_match: "Your information doesn't cover this",
  not_covered: "Your information doesn't cover this",
  invalid_output: "Your bot wasn't sure of its answer",
  unsupported_amount: "Your bot wasn't sure of the price",
  unsupported_day: "Your bot wasn't sure of the day",
  calendar_mismatch: "Your bot wasn't sure if you're open that day",
  long_message: "The customer wrote a long message",
  unavailable: "Your bot had a technical problem",
};

export function describeReason(reason: string): string {
  return Object.hasOwn(labels, reason) ? labels[reason as HandoverReason] : "Needs your reply";
}
