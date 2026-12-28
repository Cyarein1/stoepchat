import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ChatHistory } from "@/components/chat-history";
import { ConfirmButton } from "@/components/confirm-button";
import { Page } from "@/components/page";
import { requireBusiness } from "@/lib/auth/session";
import { contactColumns, contactDetail, customerName, isWhatsApp } from "@/lib/chat/contact";
import { deleteConversation } from "../actions";

export const metadata: Metadata = { title: "Chat" };

export default async function ConversationPage({ params }: PageProps<"/dashboard/conversations/[id]">) {
  const { id } = await params;
  const { db, business } = await requireBusiness();
  if (!z.uuid().safeParse(id).success) notFound();

  const { data: chat, error } = await db
    .from("conversations")
    .select(`${contactColumns}, messages (id, role, content, created_at, is_undelivered)`)
    .eq("business_id", business.id)
    .eq("id", id)
    .order("created_at", { referencedTable: "messages" })
    .maybeSingle();
  if (error) throw new Error(`Could not load the chat: ${error.code}`);
  if (!chat) notFound();

  return (
    <Page title={customerName(chat)}
      intro={[isWhatsApp(chat) && "WhatsApp", contactDetail(chat)].filter(Boolean).join(", ")}
      back={{ href: "/dashboard/conversations", label: "All chats" }}>
      <ChatHistory messages={chat.messages} />
      <ConfirmButton
        label="Delete this chat"
        question="Delete this chat for good? This also deletes any question in your queue from it, and the customer's name and contact details."
        confirmLabel="Yes, delete"
        action={deleteConversation.bind(null, id)}
      />
    </Page>
  );
}
