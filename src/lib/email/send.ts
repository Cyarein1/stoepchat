import "server-only";
import { Resend } from "resend";
import { getEmailEnv } from "@/lib/env/server";
import { EmailRefusedError } from "./errors";
import type { Email } from "./templates";

export type OutgoingEmail = Email & {
  to: string;
  replyTo?: string;
  /** Adds the "Unsubscribe" button that Gmail and others show beside the sender. */
  unsubscribeUrl?: string;
  /** The same key within 24 hours is only delivered once, so retries are safe. */
  idempotencyKey: string;
};

/** Sends with Resend, or to the local test inbox when there is no key. */
export async function sendEmail(email: OutgoingEmail): Promise<void> {
  const env = getEmailEnv();
  if (env.RESEND_API_KEY && env.EMAIL_FROM) {
    return sendWithResend(email, env.RESEND_API_KEY, env.EMAIL_FROM);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("RESEND_API_KEY and EMAIL_FROM must be set in production");
  }
  return sendToLocalInbox(email);
}

async function sendWithResend(email: OutgoingEmail, apiKey: string, from: string) {
  const { error } = await new Resend(apiKey).emails.send(
    {
      from,
      to: email.to,
      replyTo: email.replyTo,
      subject: email.subject,
      text: email.text,
      html: email.html,
      headers: unsubscribeHeaders(email),
    },
    { idempotencyKey: email.idempotencyKey },
  );
  // Resend returns errors instead of throwing them.
  if (error) {
    // Only the kind of problem: the full message can contain email addresses.
    console.error("email_refused", { reason: error.name, status: error.statusCode });
    // "validation_error" is how Resend reports an address it won't deliver to.
    // Anything else, such as an outage or a daily limit, can pass.
    const Problem = error.name === "validation_error" ? EmailRefusedError : Error;
    throw new Problem(`Resend refused the email: ${error.name}`);
  }
}

function unsubscribeHeaders({ unsubscribeUrl }: OutgoingEmail): Record<string, string> {
  if (!unsubscribeUrl) return {};
  return {
    "List-Unsubscribe": `<${unsubscribeUrl}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

/** Supabase's local test inbox. Read it at http://127.0.0.1:54324 */
async function sendToLocalInbox(email: OutgoingEmail) {
  const response = await fetch("http://127.0.0.1:54324/api/v1/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      From: { Email: "bot@example.test", Name: "StoepChat" },
      To: [{ Email: email.to }],
      ReplyTo: email.replyTo ? [{ Email: email.replyTo }] : [],
      Subject: email.subject,
      Text: email.text,
      HTML: email.html,
      Headers: unsubscribeHeaders(email),
    }),
  });
  if (!response.ok) throw new Error(`Local inbox refused the email: ${response.status}`);
}
