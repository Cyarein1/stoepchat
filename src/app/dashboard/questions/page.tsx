import type { Metadata } from "next";
import Link from "next/link";
import { ChannelBadge } from "@/components/channel-badge";
import { ChatTabs } from "@/components/chat-tabs";
import { InEnglish } from "@/components/in-english";
import { LinkButton } from "@/components/link-button";
import { card, cardList, EmptyState, Page, Section } from "@/components/page";
import { requireBusiness } from "@/lib/auth/session";
import { contactColumns, customerName, replyOption } from "@/lib/chat/contact";
import { formatTime } from "@/lib/format-time";
import { describeReason } from "@/lib/escalation/reasons";
import { QuestionStatus } from "./question-status";
import { ReplyActions } from "./reply-actions";

export const metadata: Metadata = { title: "Customer questions" };

const columns = `id, reason, customer_question, question_english, suggested_reply, suggested_reply_english, status, created_at,
  conversations (${contactColumns})` as const;

export default async function QuestionsPage() {
  const { db, business } = await requireBusiness();
  const [open, done] = await Promise.all([
    db.from("escalations").select(columns).eq("business_id", business.id)
      .in("status", ["pending", "expired"]).order("waiting_since", { ascending: false }).limit(50),
    db.from("escalations").select(columns).eq("business_id", business.id)
      .in("status", ["approved", "edited", "rejected"]).order("resolved_at", { ascending: false }).limit(20),
  ]);
  if (open.error || done.error) throw new Error("Could not load questions");

  return (
    <Page title="Waiting for you" intro="Questions your bot passed to you. Your reply goes to the customer by email or WhatsApp, wherever they asked. On your website it also shows in the chat, if that is still open.">
      <ChatTabs current="waiting" />

      {open.data.length === 0 ? (
        <EmptyState action={<LinkButton href={`/chat/${business.slug}`} variant="outline">Open your customer chat</LinkButton>}>
          Nothing is waiting for you. To see how this works, ask for a refund in your customer chat.
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {open.data.map((item) => (
            <li key={item.id} className={`${card} space-y-3 p-4 sm:p-5`}>
              <div className="flex items-start justify-between gap-3 text-sm text-muted-foreground">
                <span className="min-w-0 break-words">{customerName(item.conversations)}, {formatTime(item.created_at)}</span>
                <span className="flex shrink-0 flex-wrap justify-end gap-2">
                  <ChannelBadge channel={item.conversations.channel} />
                  <QuestionStatus status={item.status} />
                </span>
              </div>
              <Link href={`/dashboard/questions/${item.id}`}
                className="block font-heading text-xl font-semibold break-words underline-offset-4 hover:underline">
                {item.customer_question}
              </Link>
              {item.question_english && <InEnglish label="This means">{item.question_english}</InEnglish>}
              <p className="text-sm text-muted-foreground">{describeReason(item.reason)}</p>
              <ReplyActions escalationId={item.id} suggestion={item.suggested_reply}
                suggestionEnglish={item.suggested_reply_english}
                option={replyOption(item.conversations)} />
            </li>
          ))}
        </ul>
      )}

      {done.data.length > 0 && (
        <Section id="done" title="Done">
          <ul className={cardList}>
            {done.data.map((item) => (
              <li key={item.id}>
                <Link href={`/dashboard/questions/${item.id}`}
                  className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-muted">
                  <span className="min-w-0 break-words">{item.customer_question}</span>
                  <QuestionStatus status={item.status} />
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </Page>
  );
}
