"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { ChatBubble } from "@/components/chat-bubble";
import { ChatInput } from "@/components/chat-input";
import { Button } from "@/components/ui/button";
import type { HandoverReason } from "@/lib/ai/answer-schema";
import { CALENDAR } from "@/lib/calendar/information";
import { handoverMessage } from "@/lib/chat/messages";
import type { ChatTurn } from "@/lib/language/follow-up";
import { topics } from "@/lib/setup/topics";
import { askPreview, type PreviewReply } from "./actions";

type Turn = { id: number; question: string; reply?: PreviewReply };

const handoverNotes: Record<HandoverReason, string> = {
  no_match: "Nothing you added is about this, so your bot didn't guess.",
  not_covered: "Your information doesn't answer this, so your bot didn't guess.",
  invalid_output: "Your bot wasn't sure of its answer, so it held back.",
  unsupported_amount: "The answer had a price that isn't in your information, so it was stopped.",
  unsupported_day: "The answer had a day that isn't in your information, so it was stopped.",
  calendar_mismatch: "The answer didn't match your calendar, so it was stopped.",
  money: "Questions about refunds, discounts, payments or changing a booking always come to you.",
  complaint: "This customer sounds unhappy, so it comes to you.",
  person: "The customer asked for a person, so it comes to you.",
  lost_item: "The customer left or lost something, so it comes to you. Only you can look for it.",
  long_message: "Long messages come to you, so nothing in them is missed.",
  unavailable: "Your bot had a technical problem, so it would pass this to you.",
};

/** Adding an answer only helps when the information was the problem. */
const canFixWithAnswer = new Set<HandoverReason>([
  "no_match", "not_covered", "invalid_output", "unsupported_amount", "unsupported_day",
]);

/** What a customer would have seen of a turn. */
function said({ question, reply }: Turn): ChatTurn[] {
  if (!reply || reply.kind === "error") return [];
  const text = reply.kind === "handover" ? handoverMessage(reply.language) : reply.text;
  return [{ from: "customer", text: question }, { from: "business", text }];
}

export function PreviewChat({ greeting, suggestions }: { greeting: string; suggestions: string[] }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [isPending, startTransition] = useTransition();
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (turns.length > 0) end.current?.scrollIntoView({ block: "end" });
  }, [turns]);

  function ask(question: string) {
    if (isPending) return;
    const id = turns.length;
    setTurns((all) => [...all, { id, question }]);
    startTransition(async () => {
      const reply = await askPreview(question, turns.slice(-3).flatMap(said)).catch(
        (): PreviewReply => ({ kind: "error", message: "We lost the connection. Please try again." }),
      );
      setTurns((all) => all.map((turn) => (turn.id === id ? { ...turn, reply } : turn)));
    });
  }

  return (
    <div className="space-y-4">
      <div role="log" aria-label="Test chat" className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5">
        <ChatBubble>{greeting}</ChatBubble>
        {turns.map(({ id, question, reply }) => (
          <div key={id} className="space-y-4">
            <ChatBubble from="You">{question}</ChatBubble>
            {reply ? <Reply question={question} reply={reply} /> : <ChatBubble>Typing...</ChatBubble>}
          </div>
        ))}
      </div>

      {turns.length === 0 && (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">Try one of these:</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((question) => (
              <Button key={question} variant="outline" size="sm" onClick={() => ask(question)}>
                {question}
              </Button>
            ))}
          </div>
        </div>
      )}

      <ChatInput
        label="Your test question"
        placeholder="Ask what a customer would ask"
        isBusy={isPending}
        onSend={ask}
      />
      {/* Below the form, so the newest reply and the text box both stay in view. */}
      <div ref={end} />
    </div>
  );
}

/** Straight to the topic the answer came from, or to the list for other sources. */
function fixLink(source: string): string {
  if (source === CALENDAR) return "/dashboard/calendar";
  const topic = topics.find(({ title }) => title === source);
  return topic ? `/dashboard/knowledge/facts/${topic.id}` : "/dashboard/knowledge";
}

function Reply({ question, reply }: { question: string; reply: PreviewReply }) {
  if (reply.kind === "error") {
    return <p role="alert" className="text-sm text-destructive">{reply.message}</p>;
  }
  if (reply.kind === "aside") {
    return (
      <div className="space-y-1">
        <ChatBubble>{reply.text}</ChatBubble>
        <p className="text-sm text-pretty text-muted-foreground">
          Only you see this: your bot deals with small talk and unrelated messages itself. They don&apos;t come to you.
        </p>
      </div>
    );
  }
  if (reply.kind === "answer") {
    return (
      <div className="space-y-1">
        <ChatBubble>{reply.text}</ChatBubble>
        <p className="text-sm text-muted-foreground">
          Source: {reply.sourceTitles.join(", ")}.{" "}
          <Link href={fixLink(reply.sourceTitles[0])} className="font-medium text-primary underline underline-offset-4">
            Not right? Change it
          </Link>
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-1">
      <ChatBubble>{handoverMessage(reply.language)}</ChatBubble>
      <p className="text-sm text-pretty text-muted-foreground">
        Only you see this: {handoverNotes[reply.reason]}{" "}
        {canFixWithAnswer.has(reply.reason) && (
          <Link
            href={`/dashboard/knowledge/answer?question=${encodeURIComponent(question.slice(0, 200))}`}
            className="font-medium text-primary underline underline-offset-4"
          >
            Add an answer
          </Link>
        )}
      </p>
    </div>
  );
}
