import "server-only";
import { z } from "zod";
import { logError } from "@/lib/alerts/log-error";
import { getWhatsAppEnv } from "@/lib/env/server";
import { isFinal, isTemporary, WhatsAppError, WhatsAppRefusedError } from "./errors";

export type Recipient = { phoneNumberId: string; userId: string; phone: string | null };

const sentSchema = z.object({ messages: z.array(z.object({ id: z.string() })).min(1) });
const errorSchema = z.object({ error: z.object({ code: z.number() }) });

const RETRY_AFTER = 2000;

/**
 * Sends a message and returns Meta's id for it. That only means Meta accepted
 * it: if it cannot be delivered, Meta tells our webhook later.
 */
export async function sendWhatsApp(to: Recipient, text: string, replyTo?: string | null): Promise<string> {
  const body = {
    recipient_type: "individual",
    // Meta prefers the number when it has both. Customers can hide it.
    ...(to.phone ? { to: to.phone } : {}),
    recipient: to.userId,
    ...(replyTo ? { context: { message_id: replyTo } } : {}),
    type: "text",
    text: { body: text, preview_url: false },
  };
  let result = await callMeta(to.phoneNumberId, body);
  if (!result.ok && isTemporary(result.status, result.code)) {
    await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER));
    result = await callMeta(to.phoneNumberId, body);
  }
  if (result.ok) return sentSchema.parse(result.data).messages[0].id;

  // Only the kind of problem: Meta's full message can contain phone numbers.
  logError("whatsapp_refused", { status: result.status, code: result.code });
  if (isFinal(result.code)) throw new WhatsAppRefusedError(result.code);
  throw new WhatsAppError(result.code);
}

/** Shows blue ticks and "typing...". Nice to have, so a failure is ignored. */
export async function showTyping(phoneNumberId: string, messageId: string): Promise<void> {
  await callMeta(phoneNumberId, { status: "read", message_id: messageId, typing_indicator: { type: "text" } })
    .catch(() => undefined);
}

async function callMeta(phoneNumberId: string, body: object) {
  const env = getWhatsAppEnv();
  const response = await fetch(`${env.WHATSAPP_API_URL}/${phoneNumberId}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` },
    body: JSON.stringify({ messaging_product: "whatsapp", ...body }),
    signal: AbortSignal.timeout(15_000),
  });
  const data: unknown = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, data, code: errorSchema.safeParse(data).data?.error.code };
}
