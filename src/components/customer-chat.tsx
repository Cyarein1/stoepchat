"use client";

import { useEffect, useRef, useState } from "react";
import { ChatBubble } from "@/components/chat-bubble";
import { ChatInput } from "@/components/chat-input";
import { ContactForm } from "@/components/contact-form";
import { Notice } from "@/components/notice";
import { PrivacyNotice } from "@/components/privacy-notice";
import { useCustomerChat, type Message } from "@/components/use-customer-chat";
import type { PublicBusiness } from "@/lib/chat/public-business";

const senderNames = { customer: "You", bot: "Bot", team: "Team" } as const;
const LINK = "py-1 font-medium underline underline-offset-4";

type Props = { slug: string; business: PublicBusiness };

export function CustomerChat({ slug, business }: Props) {
  const chat = useCustomerChat(slug);
  const { messages, token, needsContact, isWaiting, failed, isBusy, loading } = chat;
  // Not known after a refresh: the server never sends contact details back.
  const [contactEmail, setContactEmail] = useState<string>();
  // Kept apart from needsContact, or looking for a reply would close the form while they type.
  const [isChanging, setIsChanging] = useState(false);
  const showsForm = needsContact || (isWaiting && isChanging);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messages.length > 0) end.current?.scrollIntoView({ block: "end" });
  }, [messages, showsForm, failed]);

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex-1 space-y-4">
        <div role="log" aria-label={`Chat with ${business.name}`} className="space-y-4">
          <ChatBubble>{business.bot_greeting}</ChatBubble>
          {messages.map((message, index) => (
            <ChatMessage key={index} message={message} businessName={business.name} />
          ))}
          {isBusy && <ChatBubble>Typing...</ChatBubble>}
          {loading === "loading" && messages.length === 0 && (
            <p className="text-sm text-muted-foreground">Loading your chat...</p>
          )}
        </div>
        {/* Right under the last message: at the bottom of the page people missed it. */}
        {isWaiting && !showsForm && (
          <Notice>
            <p className="font-medium">Thank you. Your details are saved.</p>
            <p className="break-words">
              We&apos;ll email our reply{contactEmail ? ` to ${contactEmail}` : " to you"}. If this page is still
              open, you&apos;ll see it here too.
            </p>
            <button type="button" className={`${LINK} text-primary`} onClick={() => setIsChanging(true)}>
              Change my details
            </button>
          </Notice>
        )}
      </div>

      {loading === "failed" && (
        <p role="alert" className="text-sm text-destructive">
          We couldn&apos;t load your earlier messages.{" "}
          <button type="button" className={LINK} onClick={chat.restore}>Try again</button>
        </p>
      )}
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {failed.error}{" "}
          <button type="button" className={LINK} onClick={() => chat.sendAgain(failed.question)}>Send again</button>
        </p>
      )}

      {showsForm && token && (
        <ContactForm
          slug={slug}
          token={token}
          businessName={business.name}
          onSaved={(email) => {
            setContactEmail(email);
            setIsChanging(false);
            chat.contactSaved();
          }}
        />
      )}
      <ChatInput label="Your question" placeholder="Type your question" isBusy={isBusy || loading === "loading"} onSend={chat.ask} />
      {messages.length > 0 && !isBusy && (
        <button
          type="button"
          className={`${LINK} self-start text-sm text-muted-foreground`}
          onClick={() => {
            setContactEmail(undefined);
            setIsChanging(false);
            chat.startAgain();
          }}
        >
          Start a new chat
        </button>
      )}
      <PrivacyNotice business={business} />
      <div ref={end} />
    </div>
  );
}

function ChatMessage({ message: { from, text, sourceTitles }, businessName }: { message: Message; businessName: string }) {
  return (
    <div className="space-y-1">
      <ChatBubble from={senderNames[from]} className={from === "team" ? "border border-primary/30 bg-secondary" : undefined}>
        {text}
      </ChatBubble>
      {from === "team" && <p className="text-sm text-muted-foreground">Reply from the team at {businessName}</p>}
      {sourceTitles.length > 0 && <p className="text-sm text-muted-foreground">Source: {sourceTitles.join(", ")}</p>}
    </div>
  );
}
