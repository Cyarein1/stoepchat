"use client";

import { SendHorizontal } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_QUESTION_LENGTH } from "@/lib/validation/chat";

type Props = { label: string; placeholder: string; isBusy: boolean; onSend: (text: string) => void };

/** The text box under a chat. Used by the owner's test chat and the customer's. */
export function ChatInput({ label, placeholder, isBusy, onSend }: Props) {
  const [draft, setDraft] = useState("");
  const text = draft.trim();
  return (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!text || isBusy) return;
        setDraft("");
        onSend(text);
      }}
    >
      <Input
        aria-label={label}
        placeholder={placeholder}
        maxLength={MAX_QUESTION_LENGTH}
        autoComplete="off"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      <Button type="submit" size="icon" aria-label="Send" disabled={isBusy || !text}>
        <SendHorizontal aria-hidden />
      </Button>
    </form>
  );
}
