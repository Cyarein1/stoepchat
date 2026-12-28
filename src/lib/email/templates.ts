import { EXPIRED_MESSAGE } from "@/lib/chat/messages";
import type { Problem } from "@/lib/whatsapp/errors";

export type Email = { subject: string; text: string; html: string };

type Business = { name: string; phone: string | null; hours: string | null; email: string | null };

/** Sent to the owner when a question needs them. */
export function ownerNotificationEmail(details: {
  reason: string;
  question: string;
  questionEnglish: string | null;
  link: string;
}): Email {
  return buildEmail("A customer question needs your reply", [
    "Your bot passed a question to you.",
    `Why: ${details.reason}`,
    `Question: ${details.question}`,
    details.questionEnglish ? `This means: ${details.questionEnglish}` : "",
    { label: "See it and reply", url: details.link },
    "If you don't reply within 24 hours, we'll tell the customer you will contact them during business hours.",
  ]);
}

const UNDELIVERED: Record<Problem, { subject: string; what: string; next: string }> = {
  account: {
    subject: "Your WhatsApp replies are not arriving",
    what: "WhatsApp refused a reply to a customer. Customers can still write to you, but replies will probably keep failing until this is fixed.",
    next: "What to do: the access token from Meta may have been cancelled or lost its access, or Meta may have blocked the account or want a payment. Check this in Meta, or ask the person who set up WhatsApp for you.",
  },
  customer: {
    subject: "A WhatsApp reply did not arrive",
    what: "WhatsApp could not deliver a reply to one customer. Your other customers are probably not affected.",
    next: "What to do: see what they asked, and contact them another way if you can.",
  },
  unclear: {
    subject: "A WhatsApp reply did not arrive",
    what: "WhatsApp did not deliver a reply to a customer. This can be a short fault at WhatsApp.",
    next: "What to do: see what they asked. If you get this email again, the WhatsApp connection needs a check.",
  },
};

/** Sent to the owner. It names no customer and repeats no message: the link shows both. */
export function undeliveredEmail(details: { problem: Problem; code: number | null | undefined; link: string }): Email {
  const { subject, what, next } = UNDELIVERED[details.problem];
  return buildEmail(subject, [
    what,
    next,
    { label: "See the chat", url: details.link },
    "The reply will not be sent again by itself. If more replies fail for the same reason, we'll wait at least 6 hours before we email you again.",
    details.code === null || details.code === undefined ? "" : `WhatsApp's error code: ${details.code}`,
  ]);
}

const ERROR_MEANINGS: Record<string, string> = {
  uncaught_error: "A page or an action stopped with an error. Somebody probably saw an error message.",
  chat_answer_failed: "The bot could not get an answer from OpenAI. The question was passed to the owner instead. If this keeps happening, check at OpenAI whether the spending limit is reached or a payment failed.",
  chat_failed: "A customer's question in the website chat was not answered. They saw an error message.",
  whatsapp_answer_failed: "A WhatsApp message was not answered. The app tries again within 15 minutes.",
  whatsapp_refused: "WhatsApp refused a message. If this keeps happening, check the access token at Meta.",
  sign_in_link_failed: "Somebody asked for a sign-in link and it could not be sent.",
  delete_account_failed: "An owner tried to delete their account and it did not work. They were asked to try again.",
};

/** Sent to whoever runs the app. It names no customer and no business: the log has the rest. */
export function operatorAlertEmail(details: { event: string; code: string; at: Date }): Email {
  const { event, code, at } = details;
  const time = at.toLocaleString("en-ZA", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Johannesburg" });
  return buildEmail(`Something went wrong in the app: ${event}`, [
    ERROR_MEANINGS[event] ?? "Something in the app did not work.",
    `When: ${time}`,
    `Name of the error: ${event}`,
    code ? `Code: ${code}` : "",
    "What to do: search for the name of the error in the app's log at Vercel. The log is only kept for a short time, so look soon.",
    "If the same error happens again, we'll wait 6 hours before we email you about it again.",
  ]);
}

/** The owner's approved or edited reply, sent to the customer. */
export function customerReplyEmail(details: {
  business: Business;
  customerName: string;
  question: string;
  reply: string;
}): Email {
  const { business } = details;
  return buildEmail(`${business.name} replied to your question`, [
    `Hi ${details.customerName},`,
    `You asked: ${details.question}`,
    details.reply,
    signOff(business),
    replyNote(business),
  ]);
}

/**
 * Sent when nobody replied within 24 hours. It does not repeat the question:
 * nobody has read it, and the address may belong to someone else, so this email
 * must not carry a stranger's text.
 */
export function expiredEmail(details: { business: Business; customerName: string }): Email {
  const { business } = details;
  return buildEmail(`Your question to ${business.name}`, [
    `Hi ${details.customerName},`,
    `Thank you for your question. ${EXPIRED_MESSAGE}`,
    business.hours ? `Business hours: ${business.hours}` : "",
    signOff(business),
    replyNote(business),
  ]);
}

/**
 * Asks for a Google review. Everyone gets the same words, and nothing here
 * steers unhappy customers elsewhere. The job is not mentioned: what somebody
 * went to a clinic for, say, does not belong in an email.
 */
export function reviewRequestEmail(details: {
  business: Business;
  customerName: string;
  reviewLink: string;
  optOutLink: string;
  isReminder: boolean;
}): Email {
  const { business, isReminder } = details;
  return buildEmail(`${isReminder ? "Reminder: " : ""}Would you review ${business.name}?`, [
    `Hi ${details.customerName},`,
    isReminder
      ? `A few days ago we asked if you would review ${business.name} on Google. If you already have, thank you, and please ignore this email. We won't remind you again.`
      : `Thank you for choosing ${business.name}. Would you tell others about your experience in a short Google review? Honest feedback helps, good or bad.`,
    { label: "Write a review", url: details.reviewLink },
    signOff(business),
    replyNote(business),
    { label: "Stop review emails from this business", url: details.optOutLink, isQuiet: true },
  ]);
}

/** Without a business email, a customer's reply would silently reach nobody. */
function replyNote(business: Business): string {
  return business.email ? "" : "Please don't reply to this email. Nobody will see it.";
}

function signOff(business: Business): string {
  return business.phone ? `${business.name}\n${business.phone}` : business.name;
}

type Block = string | { label: string; url: string; isQuiet?: boolean };

const BUTTON_STYLE =
  "display:inline-block;padding:12px 20px;border-radius:12px;background:#1f49d6;color:#ffffff;text-decoration:none";

/** One list of paragraphs makes both the plain text and the HTML version. */
function buildEmail(subject: string, blocks: Block[]): Email {
  const used = blocks.filter((block) => block !== "");
  const text = used
    .map((block) => (typeof block === "string" ? block : `${block.label}: ${block.url}`))
    .join("\n\n");
  const html = used
    .map((block) =>
      typeof block === "string"
        ? `<p>${escapeHtml(block).replaceAll("\n", "<br>")}</p>`
        : `<p><a href="${escapeHtml(block.url)}" style="${block.isQuiet ? "font-size:14px;color:#555555" : BUTTON_STYLE}">${escapeHtml(block.label)}</a></p>`,
    )
    .join("\n");

  return {
    // A line break in a subject could be used to add extra email headers.
    subject: subject.replace(/\s+/g, " ").trim(),
    text,
    html: `<div style="font-family:sans-serif;font-size:16px;line-height:1.5;max-width:560px">\n${html}\n</div>`,
  };
}

/** Customers type some of this text, so it must never be treated as HTML. */
function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  };
  return value.replace(/[&<>"']/g, (character) => entities[character]);
}
