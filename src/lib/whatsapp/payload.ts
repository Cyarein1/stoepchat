import { z } from "zod";

export type IncomingMessage = {
  id: string;
  /** Meta's id for the business's number. */
  phoneNumberId: string;
  /** Meta's id for the customer. Always there, unlike the phone number. */
  userId: string;
  phone: string | null;
  name: string | null;
  isText: boolean;
  /** What they typed, or the words under a photo. */
  body: string;
  sentAt: string;
};

export type WebhookEvents = {
  messages: IncomingMessage[];
  /** Messages of ours that Meta could not deliver. */
  failures: { phoneNumberId: string; messageId: string; code: number | null }[];
  /** Customers who changed their number and so got a new id. */
  newIds: { phoneNumberId: string; from: string; to: string }[];
};

// Only the parts we use. Meta adds fields often, and those must not break this.
const id = z.string().min(1).max(300);
const caption = z.object({ caption: z.string().optional() }).optional();
const messageSchema = z.object({
  id,
  from: z.string().optional(),
  from_user_id: id.optional(),
  timestamp: z.string().regex(/^\d{9,11}$/),
  type: z.string(),
  text: z.object({ body: z.string() }).optional(),
  image: caption, video: caption, document: caption,
  system: z.object({ user_id: id.optional(), previous_user_id: id.optional() }).optional(),
});
const valueSchema = z.object({
  metadata: z.object({ phone_number_id: id }),
  contacts: z.array(z.object({
    user_id: id.optional(),
    wa_id: z.string().optional(),
    profile: z.object({ name: z.string().optional() }).optional(),
  })).default([]),
  // Checked one by one below, so one strange message cannot hide the others.
  messages: z.array(z.unknown()).default([]),
  statuses: z.array(z.unknown()).default([]),
});
const statusSchema = z.object({
  id, status: z.literal("failed"), errors: z.array(z.object({ code: z.number() })).default([]),
});
const webhookSchema = z.object({
  entry: z.array(z.object({ changes: z.array(z.object({ field: z.string(), value: z.unknown() })) })),
});

/** Not questions, so they need no reply at all. */
const IGNORED = ["reaction", "system", "ephemeral"];

/** Turns Meta's format into ours. Anything we don't recognise is left out. */
export function readWebhook(payload: unknown): WebhookEvents {
  const events: WebhookEvents = { messages: [], failures: [], newIds: [] };
  const changes = webhookSchema.safeParse(payload).data?.entry.flatMap((entry) => entry.changes) ?? [];

  for (const change of changes) {
    const value = change.field === "messages" ? valueSchema.safeParse(change.value).data : undefined;
    if (!value) continue;
    const phoneNumberId = value.metadata.phone_number_id;

    for (const item of value.statuses) {
      const status = statusSchema.safeParse(item).data;
      if (status) events.failures.push({ phoneNumberId, messageId: status.id, code: status.errors[0]?.code ?? null });
    }
    for (const item of value.messages) {
      const message = messageSchema.safeParse(item).data;
      if (!message) continue;
      const { system } = message;
      if (system?.user_id && system.previous_user_id) {
        events.newIds.push({ phoneNumberId, from: system.previous_user_id, to: system.user_id });
      }
      const userId = message.from_user_id ?? message.from;
      if (!userId || IGNORED.includes(message.type)) continue;
      const contact = value.contacts.find((one) => one.user_id === userId || one.wa_id === message.from) ?? value.contacts[0];
      events.messages.push({
        id: message.id, phoneNumberId, userId,
        phone: message.from ?? null,
        name: cleanName(contact?.profile?.name),
        isText: message.type === "text",
        body: (message.text?.body ?? message.image?.caption ?? message.video?.caption ?? message.document?.caption ?? "").trim(),
        sentAt: new Date(Number(message.timestamp) * 1000).toISOString(),
      });
    }
  }
  return events;
}

/** Customers choose this name themselves, so it is one short line at most. */
function cleanName(name: string | undefined): string | null {
  return name?.replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 80) || null;
}
