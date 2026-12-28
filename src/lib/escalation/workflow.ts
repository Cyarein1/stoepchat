import { createHash } from "node:crypto";
import { EmailRefusedError } from "@/lib/email/errors";
import type { OutgoingEmail } from "@/lib/email/send";
import type { Recipient } from "@/lib/whatsapp/send";
import { WhatsAppRefusedError, WINDOW_CLOSED } from "@/lib/whatsapp/errors";
import { isWindowOpen, WHATSAPP_EXPIRES_AFTER } from "@/lib/whatsapp/window";
import { replyIsLate } from "@/lib/whatsapp/wording";
import { looksIsiZulu } from "@/lib/language/detect";
import { customerReplyEmail, expiredEmail, ownerNotificationEmail } from "@/lib/email/templates";
import { describeReason } from "./reasons";

export type EscalationStatus = "pending" | "approved" | "edited" | "rejected" | "expired";

/** Where a reply goes: back to the place the customer asked from. */
export type Customer =
  | { channel: "email"; name: string; email: string }
  | {
      channel: "whatsapp";
      to: Recipient;
      /** Meta's id for the question, so the reply can quote it. */
      questionId: string | null;
      lastMessageAt: string;
    };

export type Escalation = {
  id: string;
  conversationId: string;
  status: EscalationStatus;
  reason: string;
  question: string;
  createdAt: string;
  /** What it means, when it was not a complete question in English. */
  questionEnglish: string | null;
  suggestedReply: string | null;
  suggestedReplyEnglish: string | null;
  waitingSince: string;
  /**
   * Null when there is nowhere to reply. On the website that is until customers
   * share their details and agree to be contacted. On WhatsApp they wrote first.
   */
  customer: Customer | null;
  business: {
    id: string;
    ownerId: string;
    name: string;
    phone: string | null;
    hours: string | null;
    email: string | null;
    escalationEmail: string | null;
  };
};

export type StatusChange = {
  status: EscalationStatus;
  final_reply?: string | null;
  resolved_at?: string | null;
};

/** The database and email, passed in so these rules can be tested without either. */
export type WorkflowDependencies = {
  store: {
    load: (id: string) => Promise<Escalation | null>;
    /** Changes the status only if it is still `from`. Returns false if it was not. */
    changeStatus: (id: string, from: EscalationStatus, change: StatusChange) => Promise<boolean>;
    addOwnerMessage: (escalation: Escalation, reply: string, whatsappId: string | null) => Promise<void>;
    closeConversationIfDone: (escalation: Escalation) => Promise<void>;
    /** True when another question in this chat has already expired. */
    hasOtherExpired: (escalation: Escalation) => Promise<boolean>;
  };
  sendEmail: (email: OutgoingEmail) => Promise<void>;
  /** Returns Meta's id for the message. */
  sendWhatsApp: (to: Recipient, text: string, replyTo?: string | null) => Promise<string>;
};

export type ReplyResult =
  | "sent" | "not_found" | "already_handled" | "no_contact" | "email_failed"
  | "window_closed" // more than 24 hours since the customer wrote on WhatsApp
  | "whatsapp_failed";

// Expired questions can still be answered: by then we have promised the
// customer that the team will be in touch.
const ANSWERABLE: EscalationStatus[] = ["pending", "expired"];

/** The owner approved the suggestion or wrote their own reply. */
export async function sendOwnerReply(
  deps: WorkflowDependencies,
  id: string,
  reply: string,
  now = Date.now(),
): Promise<ReplyResult> {
  const { store } = deps;
  const escalation = await store.load(id);
  if (!escalation) return "not_found";
  if (!ANSWERABLE.includes(escalation.status)) return "already_handled";
  const { customer } = escalation;
  if (!customer) return "no_contact";
  if (customer.channel === "whatsapp" && !isWindowOpen(customer.lastMessageAt, now)) return "window_closed";

  // Change the status first. If the owner taps twice, or the 24-hour job runs
  // at the same moment, only one of them gets past this line.
  const status = reply === escalation.suggestedReply ? "approved" : "edited";
  const change = { status, final_reply: reply, resolved_at: new Date().toISOString() } as const;
  if (!(await store.changeStatus(id, escalation.status, change))) return "already_handled";

  let whatsappId: string | null = null;
  try {
    whatsappId = await deliverReply(deps, escalation, customer, reply);
  } catch (error) {
    // Not sent, so it is not handled. Put it back in the queue.
    await store.changeStatus(id, status, {
      status: escalation.status,
      final_reply: null,
      resolved_at: null,
    });
    if (customer.channel === "email") return "email_failed";
    return error instanceof WhatsAppRefusedError && error.code === WINDOW_CLOSED ? "window_closed" : "whatsapp_failed";
  }

  await store.addOwnerMessage(escalation, reply, whatsappId);
  await store.closeConversationIfDone(escalation);
  return "sent";
}

/** Returns Meta's id for the message, or null for an email. */
async function deliverReply(
  { sendEmail, sendWhatsApp }: WorkflowDependencies,
  { id, business, question }: Escalation,
  customer: Customer,
  reply: string,
): Promise<string | null> {
  if (customer.channel === "whatsapp") return sendWhatsApp(customer.to, reply, customer.questionId);
  await sendEmail({
    ...customerReplyEmail({ business, customerName: customer.name, question, reply }),
    to: customer.email,
    replyTo: business.email ?? undefined,
    // Includes the text, so trying again after changing it sends the new version.
    idempotencyKey: `reply-${id}-${createHash("sha256").update(reply).digest("hex").slice(0, 16)}`,
  });
  return null;
}

/** The owner chose not to reply. The customer is not told. */
export async function rejectEscalation(
  { store }: Pick<WorkflowDependencies, "store">,
  id: string,
): Promise<"rejected" | "not_found" | "already_handled"> {
  const escalation = await store.load(id);
  if (!escalation) return "not_found";
  const change = { status: "rejected", resolved_at: new Date().toISOString() } as const;
  const isAnswerable = ANSWERABLE.includes(escalation.status);
  if (!isAnswerable || !(await store.changeStatus(id, escalation.status, change))) {
    return "already_handled";
  }
  await store.closeConversationIfDone(escalation);
  return "rejected";
}

const HOUR = 60 * 60 * 1000;
export const EXPIRES_AFTER = 24 * HOUR;
/** A day of retries. After that the news is too old to be useful. */
export const STOP_RETRYING_AFTER = 48 * HOUR;

/** When the customer must be told that a reply is late. */
export const expiresAfter = (channel: string) => (channel === "whatsapp" ? WHATSAPP_EXPIRES_AFTER : EXPIRES_AFTER);

/** Nobody replied in time. */
export async function expireEscalation(
  deps: WorkflowDependencies,
  id: string,
  now = Date.now(),
): Promise<"expired" | "expired_not_told" | "skipped" | "email_failed"> {
  const { store } = deps;
  const escalation = await store.load(id);
  if (!escalation || !(await store.changeStatus(id, "pending", { status: "expired" }))) {
    return "skipped";
  }
  const { customer } = escalation;
  if (!customer) return "expired"; // Nobody to tell.
  if (customer.channel === "whatsapp" && !isWindowOpen(customer.lastMessageAt, now)) return "expired_not_told";

  try {
    // One chat, one message, however many questions were left open.
    if (await store.hasOtherExpired(escalation)) return "expired";
    await tellReplyIsLate(deps, escalation, customer);
    return "expired";
  } catch (error) {
    // Without this, a mistyped address would be tried every 15 minutes forever.
    // The question stays expired, so the owner still sees it and can answer.
    const isTooOld = now - Date.parse(escalation.waitingSince) >= STOP_RETRYING_AFTER;
    if (error instanceof EmailRefusedError || error instanceof WhatsAppRefusedError || isTooOld) return "expired_not_told";
    // Back to pending, so the next scheduled run tries again.
    await store.changeStatus(id, "expired", { status: "pending" });
    return "email_failed";
  }
}

async function tellReplyIsLate(
  { sendEmail, sendWhatsApp }: WorkflowDependencies,
  { id, business, question }: Escalation,
  customer: Customer,
): Promise<void> {
  if (customer.channel === "whatsapp") {
    await sendWhatsApp(customer.to, replyIsLate(business, looksIsiZulu(question)));
    return;
  }
  await sendEmail({
    ...expiredEmail({ business, customerName: customer.name }),
    to: customer.email,
    replyTo: business.email ?? undefined,
    idempotencyKey: `expired-${id}`,
  });
}

export type NotifyDependencies = Pick<WorkflowDependencies, "sendEmail"> & {
  /** Marks the owner as notified. Returns false if that was already done. */
  claimNotification: (id: string) => Promise<boolean>;
  releaseNotification: (id: string) => Promise<void>;
  /** False when this chat already has an unanswered question the owner knows of. */
  isWorthAnEmail: (escalation: Escalation) => Promise<boolean>;
  ownerSignInEmail: (ownerId: string) => Promise<string | null>;
  appUrl: string;
};

export async function notifyOwner(
  deps: NotifyDependencies,
  escalation: Escalation,
): Promise<"sent" | "skipped" | "email_failed"> {
  if (escalation.status !== "pending" || !(await deps.claimNotification(escalation.id))) {
    return "skipped";
  }
  try {
    if (!(await deps.isWorthAnEmail(escalation))) return "skipped";
    const { business } = escalation;
    const to = business.escalationEmail ?? (await deps.ownerSignInEmail(business.ownerId));
    if (!to) throw new Error("No email address for the owner");
    await deps.sendEmail({
      ...ownerNotificationEmail({
        reason: describeReason(escalation.reason),
        question: escalation.question,
        questionEnglish: escalation.questionEnglish,
        link: `${deps.appUrl}/dashboard/questions/${escalation.id}`,
      }),
      to,
      // A question that was reopened is news again.
      idempotencyKey: `notify-${escalation.id}-${Date.parse(escalation.waitingSince)}`,
    });
    return "sent";
  } catch {
    await deps.releaseNotification(escalation.id); // The scheduled job tries again.
    return "email_failed";
  }
}
