import type { OutgoingEmail } from "@/lib/email/send";
import { reviewRequestEmail } from "@/lib/email/templates";
import { parseReviewLink } from "./link";

export type ReviewEmailKind = "request" | "reminder";

export type ReviewRequest = {
  id: string;
  optOutToken: string;
  createdAt: string;
  sentAt: string | null;
  reminderSentAt: string | null;
  customer: { name: string; email: string; hasConsent: boolean; hasOptedOut: boolean };
  business: {
    id: string;
    name: string;
    phone: string | null;
    hours: string | null;
    email: string | null;
    googleReviewUrl: string | null;
  };
};

const DAY = 24 * 60 * 60 * 1000;
export const REMIND_AFTER = 3 * DAY;
/** Past these ages an email would only confuse, for example after an outage. */
export const REQUEST_TOO_OLD = 7 * DAY;
export const REMINDER_TOO_OLD = 14 * DAY;

/**
 * Is it time for this email? Note what is NOT here: nothing about how the job
 * went or whether the customer was happy. Asking only happy customers ("review
 * gating") breaks Google's policies, so the app never collects that at all.
 */
export function isDue(request: ReviewRequest, kind: ReviewEmailKind, now: number): boolean {
  if (kind === "request") {
    return !request.sentAt && now - Date.parse(request.createdAt) < REQUEST_TOO_OLD;
  }
  if (!request.sentAt || request.reminderSentAt) return false; // At most one reminder.
  const age = now - Date.parse(request.sentAt);
  return age >= REMIND_AFTER && age < REMINDER_TOO_OLD;
}

export type ReviewDependencies = {
  load: (id: string) => Promise<ReviewRequest | null>;
  /** Marks the email as sent. Returns false if that was already done. */
  claim: (id: string, kind: ReviewEmailKind) => Promise<boolean>;
  release: (id: string, kind: ReviewEmailKind) => Promise<void>;
  isWithinLimits: (request: ReviewRequest) => Promise<boolean>;
  sendEmail: (email: OutgoingEmail) => Promise<void>;
  appUrl: string;
};

export type ReviewEmailResult =
  | "sent" | "not_due" | "not_allowed" | "no_link" | "limited" | "email_failed";

export async function sendReviewEmail(
  deps: ReviewDependencies,
  id: string,
  kind: ReviewEmailKind,
  now = Date.now(),
): Promise<ReviewEmailResult> {
  const request = await deps.load(id);
  if (!request || !isDue(request, kind, now)) return "not_due";

  const { customer, business } = request;
  // Read fresh for every email, so an opt-out also stops a reminder that was
  // already on its way.
  if (!customer.hasConsent || customer.hasOptedOut) return "not_allowed";
  const reviewLink = parseReviewLink(business.googleReviewUrl);
  if (!reviewLink) return "no_link";
  if (!(await deps.isWithinLimits(request))) return "limited"; // Tried again next hour.

  // Marked first, so a double tap or an overlapping run cannot send two.
  if (!(await deps.claim(id, kind))) return "not_due";
  try {
    await deps.sendEmail({
      ...reviewRequestEmail({
        business,
        customerName: customer.name,
        reviewLink,
        optOutLink: `${deps.appUrl}/opt-out/${request.optOutToken}`,
        isReminder: kind === "reminder",
      }),
      to: customer.email,
      replyTo: business.email ?? undefined,
      unsubscribeUrl: `${deps.appUrl}/api/opt-out/${request.optOutToken}`,
      idempotencyKey: `review-${kind}-${id}`,
    });
    return "sent";
  } catch {
    await deps.release(id, kind);
    return "email_failed";
  }
}
