"use client";

import { useId, useState, useTransition } from "react";
import { InEnglish } from "@/components/in-english";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ReplyOption } from "@/lib/chat/contact";
import { MAX_REPLY_LENGTH } from "@/lib/validation/reply";
import { rejectQuestion, sendReply } from "./actions";

type Props = {
  escalationId: string;
  suggestion: string | null;
  /** What the suggestion says, when it is in another language. */
  suggestionEnglish: string | null;
  /** Whether a reply can reach the customer now, and what to know about it. */
  option: ReplyOption;
};

/** Approve, edit or reject. Each is one tap from the queue. */
export function ReplyActions({ escalationId, suggestion, suggestionEnglish, option }: Props) {
  const { canReply, note } = option;
  const [mode, setMode] = useState<"choose" | "edit" | "reject">("choose");
  const [text, setText] = useState(suggestion ?? "");
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();
  const fieldId = useId();

  function run(action: () => Promise<{ error?: string }>) {
    setError(undefined);
    startTransition(async () => {
      try {
        setError((await action()).error);
      } catch {
        setError("That didn't work. Please check your internet and try again.");
      }
    });
  }

  return (
    <div className="space-y-3">
      {suggestion && mode !== "edit" && (
        <div className="space-y-1 rounded-xl bg-muted p-4">
          <p className="text-sm font-semibold text-muted-foreground">Suggested reply (draft, please check it)</p>
          <p className="break-words whitespace-pre-line">{suggestion}</p>
          {suggestionEnglish && <InEnglish>{suggestionEnglish}</InEnglish>}
        </div>
      )}
      {note && <p className="text-sm text-pretty text-muted-foreground">{note}</p>}

      {mode === "edit" && (
        <div className="space-y-2">
          <Label htmlFor={fieldId}>Your reply</Label>
          <Textarea id={fieldId} autoFocus maxLength={MAX_REPLY_LENGTH} value={text}
            onChange={(event) => setText(event.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Button disabled={isPending || !text.trim()} onClick={() => run(() => sendReply(escalationId, text))}>
              {isPending ? "Sending..." : "Send reply"}
            </Button>
            <Button variant="ghost" disabled={isPending} onClick={() => setMode("choose")}>Back</Button>
          </div>
        </div>
      )}

      {mode === "choose" && (
        <div className="flex flex-wrap gap-2">
          {canReply && suggestion && (
            <Button className="w-full sm:w-auto" disabled={isPending} onClick={() => run(() => sendReply(escalationId, suggestion))}>
              {isPending ? "Sending..." : "Approve and send"}
            </Button>
          )}
          {canReply && (
            <Button variant={suggestion ? "outline" : "default"} disabled={isPending} onClick={() => setMode("edit")}>
              {suggestion ? "Edit" : "Write a reply"}
            </Button>
          )}
          <Button variant="ghost" className="first:-ml-5" disabled={isPending} onClick={() => setMode("reject")}>Reject</Button>
        </div>
      )}

      {mode === "reject" && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">Close this without replying?</span>
          <Button size="sm" variant="destructive" disabled={isPending} onClick={() => run(() => rejectQuestion(escalationId))}>
            {isPending ? "Closing..." : "Yes, close it"}
          </Button>
          <Button size="sm" variant="ghost" disabled={isPending} onClick={() => setMode("choose")}>Back</Button>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
