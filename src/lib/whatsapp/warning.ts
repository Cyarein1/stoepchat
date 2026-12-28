import type { OutgoingEmail } from "@/lib/email/send";
import { undeliveredEmail } from "@/lib/email/templates";
import { problemBehind, type Problem } from "./errors";

export type Undelivered = {
  /** Null when the reply went out before there was a chat. */
  conversationId: string | null;
  code: number | null | undefined;
};

/** The database and email, passed in so these rules can be tested without either. */
export type WarningDependencies = {
  /** False when the owner was warned about this kind of problem a short while ago. */
  claim: (problem: Problem) => Promise<boolean>;
  release: (problem: Problem) => Promise<void>;
  findOwnerEmail: () => Promise<string | null>;
  sendEmail: (email: OutgoingEmail) => Promise<void>;
  appUrl: string;
};

/**
 * Tells the owner that WhatsApp did not deliver a reply. When the access token
 * stops working every reply fails, so this sends one email and then keeps quiet
 * for a while. Each kind of problem counts apart: one customer who cannot
 * receive a message must not hide that nobody can.
 */
export async function warnAboutUndelivered(
  deps: WarningDependencies, { conversationId, code }: Undelivered, now = Date.now(),
): Promise<"sent" | "skipped" | "email_failed"> {
  const problem = problemBehind(code);
  if (!(await deps.claim(problem))) return "skipped";
  try {
    const to = await deps.findOwnerEmail();
    if (!to) throw new Error("No email address for the owner");
    const link = `${deps.appUrl}/dashboard/conversations${conversationId ? `/${conversationId}` : ""}`;
    await deps.sendEmail({
      ...undeliveredEmail({ problem, code, link }),
      to,
      idempotencyKey: `undelivered-${problem}-${conversationId ?? "no-chat"}-${now}`,
    });
    return "sent";
  } catch {
    await deps.release(problem); // The next reply that fails tries again.
    return "email_failed";
  }
}
