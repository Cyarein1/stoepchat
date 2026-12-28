import type { Metadata } from "next";
import { z } from "zod";
import { ChannelBadge } from "@/components/channel-badge";
import { ChatHistory } from "@/components/chat-history";
import { InEnglish } from "@/components/in-english";
import { LinkButton } from "@/components/link-button";
import { card, Page, Section } from "@/components/page";
import { requireBusiness } from "@/lib/auth/session";
import { contactColumns, contactDetail, customerName, replyOption } from "@/lib/chat/contact";
import { describeReason } from "@/lib/escalation/reasons";
import { loadEscalation } from "@/lib/escalation/store";
import { QuestionStatus } from "../question-status";
import { ReplyActions } from "../reply-actions";

export const metadata: Metadata = { title: "Customer question" };

/** Where the link in the owner's email leads. */
export default async function QuestionPage({ params }: PageProps<"/dashboard/questions/[id]">) {
  const { id } = await params;
  const { db, business } = await requireBusiness();
  const escalation = z.uuid().safeParse(id).success ? await loadEscalation(db, id) : null;

  if (!escalation) {
    return (
      <Page title="We couldn't find that question"
        intro="It may have been deleted, or it may belong to a different account.">
        <LinkButton href="/dashboard/questions">See all questions</LinkButton>
      </Page>
    );
  }

  const { data: chat, error } = await db
    .from("conversations")
    .select(`${contactColumns}, messages (id, role, content, created_at, is_undelivered)`)
    .eq("business_id", business.id)
    .eq("id", escalation.conversationId)
    .order("created_at", { referencedTable: "messages" })
    .single();
  if (error) throw new Error(`Could not load the chat: ${error.code}`);

  const isOpen = escalation.status === "pending" || escalation.status === "expired";
  return (
    <Page
      title={escalation.question}
      back={{ href: "/dashboard/questions", label: "All questions" }}
      intro={describeReason(escalation.reason)}
    >
      {escalation.questionEnglish && <InEnglish label="This means">{escalation.questionEnglish}</InEnglish>}
      <div className="flex flex-wrap items-center gap-3">
        <QuestionStatus status={escalation.status} />
        <ChannelBadge channel={chat.channel} />
        <span className="min-w-0 break-words text-muted-foreground">
          From {[customerName(chat), contactDetail(chat)].filter(Boolean).join(", ")}
        </span>
      </div>

      {isOpen && (
        <div className={`${card} p-4 sm:p-5`}>
          <ReplyActions escalationId={escalation.id} suggestion={escalation.suggestedReply}
            suggestionEnglish={escalation.suggestedReplyEnglish}
            option={replyOption(chat)} />
        </div>
      )}

      <Section id="chat" title="The whole chat">
        <ChatHistory messages={chat.messages} />
      </Section>
    </Page>
  );
}
