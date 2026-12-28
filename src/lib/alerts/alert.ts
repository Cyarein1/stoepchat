import type { OutgoingEmail } from "@/lib/email/send";
import { operatorAlertEmail } from "@/lib/email/templates";
import type { ErrorDetails } from "./log-error";

/** The database and email, passed in so these rules can be tested without either. */
export type AlertDependencies = {
  /** False when this kind of error was already emailed about, or there were too many today. */
  claim: (kind: string) => Promise<boolean>;
  sendEmail: (email: OutgoingEmail) => Promise<void>;
  /** Empty when nobody wants these emails. */
  to: string | undefined;
};

export const QUIET_HOURS = 6;

/**
 * One email per kind of error, and then silence for a while: when OpenAI is
 * down every question fails, and a hundred emails help nobody.
 */
export async function alert(
  { claim, sendEmail, to }: AlertDependencies, event: string, details: ErrorDetails, now = Date.now(),
): Promise<"sent" | "skipped"> {
  if (!to) return "skipped";
  // A page that crashes must not hide that another page crashes too.
  const page = typeof details === "object" ? details.routePath : undefined;
  const kind = typeof page === "string" ? `${event}:${page}` : event;
  // Without the database we cannot count. It is probably the database that is
  // down, so the email matters most now. The key below still stops repeats.
  if (!(await claim(kind).catch(() => true))) return "skipped";
  await sendEmail({
    ...operatorAlertEmail({ event, code: codeOf(details), at: new Date(now) }),
    to,
    // Resend delivers the same key only once, whichever server sends it.
    idempotencyKey: `alert-${kind}-${Math.floor(now / (QUIET_HOURS * 3_600_000))}`,
  });
  return "sent";
}

/** Only codes go into the email. Messages can quote something private, so they stay in the log. */
function codeOf(details: ErrorDetails): string {
  if (typeof details === "string") return details;
  const { code, status, digest, routePath } = details ?? {};
  return [code, status, digest, routePath].filter((part) => (typeof part === "string" && part) || typeof part === "number").join(", ");
}
