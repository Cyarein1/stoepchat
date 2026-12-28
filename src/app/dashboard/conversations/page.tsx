import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { ChannelBadge } from "@/components/channel-badge";
import { ChatTabs } from "@/components/chat-tabs";
import { LinkButton } from "@/components/link-button";
import { cardList, EmptyState, Page } from "@/components/page";
import { requireBusiness } from "@/lib/auth/session";
import { customerName } from "@/lib/chat/contact";
import { formatTime } from "@/lib/format-time";

export const metadata: Metadata = { title: "All chats" };

const PAGE_SIZE = 25;

export default async function ConversationsPage({ searchParams }: PageProps<"/dashboard/conversations">) {
  const { before } = await searchParams;
  const { db, business } = await requireBusiness();

  let query = db
    .from("conversations")
    .select("id, channel, visitor_name, whatsapp_name, last_customer_message_at, messages (content)")
    .eq("business_id", business.id)
    .eq("messages.role", "customer")
    .order("last_customer_message_at", { ascending: false })
    .order("created_at", { referencedTable: "messages", ascending: false })
    .limit(1, { referencedTable: "messages" })
    .limit(PAGE_SIZE + 1); // One extra tells us whether there are older chats.
  const cursor = z.iso.datetime({ offset: true }).safeParse(before).data;
  if (cursor) query = query.lt("last_customer_message_at", cursor);
  const { data, error } = await query;
  if (error) throw new Error(`Could not load chats: ${error.code}`);
  const chats = data.slice(0, PAGE_SIZE);

  return (
    <Page title="All chats" intro="Everything customers asked, newest first.">
      <ChatTabs current="all" />
      {chats.length === 0 ? (
        <EmptyState
          action={
            <LinkButton href={cursor ? "/dashboard/conversations" : "/dashboard/share"}>
              {cursor ? "See the newest" : "Share your bot"}
            </LinkButton>
          }
        >
          {cursor ? "There are no older chats." : "No chats yet. Share your bot so customers can find it."}
        </EmptyState>
      ) : (
        <ul className={cardList}>
          {chats.map(({ id, messages, ...chat }) => (
            <li key={id}>
              <Link href={`/dashboard/conversations/${id}`} className="block space-y-1 px-4 py-3 hover:bg-muted">
                <span className="line-clamp-2 break-words">{messages[0]?.content ?? "No messages"}</span>
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                  {customerName(chat)}, {formatTime(chat.last_customer_message_at)}
                  <ChannelBadge channel={chat.channel} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {data.length > PAGE_SIZE && (
        <LinkButton variant="outline"
          href={`/dashboard/conversations?before=${encodeURIComponent(chats[chats.length - 1].last_customer_message_at)}`}>
          Older chats
        </LinkButton>
      )}
    </Page>
  );
}
