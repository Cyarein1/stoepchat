import { formatTime } from "@/lib/format-time";
import { isWindowOpen, windowCloses } from "@/lib/whatsapp/window";

/** Everything the screens need to say who asked and how to reach them. */
export const contactColumns =
  "channel, visitor_name, visitor_email, whatsapp_name, whatsapp_phone, last_customer_message_at" as const;

export type ChatContact = {
  channel: string;
  visitor_name: string | null;
  visitor_email: string | null;
  whatsapp_name: string | null;
  whatsapp_phone: string | null;
  last_customer_message_at: string;
};

/** Customers choose their own WhatsApp name, and some have none. */
export const customerName = (chat: Pick<ChatContact, "channel" | "visitor_name" | "whatsapp_name">) =>
  chat.channel === "whatsapp" ? (chat.whatsapp_name ?? "WhatsApp customer") : (chat.visitor_name ?? "Visitor");

export const isWhatsApp = (chat: Pick<ChatContact, "channel">) => chat.channel === "whatsapp";

/** An email address or phone number, if the customer shared one. */
export const contactDetail = (chat: ChatContact) =>
  isWhatsApp(chat) ? (chat.whatsapp_phone && `+${chat.whatsapp_phone.replace(/^\+/, "")}`) : chat.visitor_email;

export type ReplyOption = { canReply: boolean; note: string | null };

/** Can the owner reply right now, and what should they know about it? */
export function replyOption(chat: ChatContact, now = Date.now()): ReplyOption {
  if (!isWhatsApp(chat)) {
    return chat.visitor_email
      ? { canReply: true, note: null }
      : { canReply: false, note: "This customer hasn't left an email address yet, so you can't reply." };
  }
  if (isWindowOpen(chat.last_customer_message_at, now)) {
    const until = formatTime(windowCloses(chat.last_customer_message_at).toISOString());
    return { canReply: true, note: `WhatsApp lets you reply until ${until}.` };
  }
  const phone = contactDetail(chat);
  return {
    canReply: false,
    note: `WhatsApp only lets you reply within 24 hours of a customer's last message. ${
      phone ? `You can phone them on ${phone}, or reply here when they write again.` : "You can reply here when they write again."
    }`,
  };
}
