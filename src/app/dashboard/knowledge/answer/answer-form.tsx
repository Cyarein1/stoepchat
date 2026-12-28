"use client";

import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { LinkButton } from "@/components/link-button";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { MAX_ANSWER_CHARS } from "@/lib/knowledge/qa";
import { saveAnswer } from "../actions";

type Props = {
  documentId?: string;
  question: string;
  answer: string;
};

export function AnswerForm({ documentId, question, answer }: Props) {
  const [state, action, isPending] = useActionState(saveAnswer, {});

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="documentId" value={state.values?.documentId || documentId || ""} />
      <FormField name="question" label="Question" placeholder="Do you sell gift vouchers?"
        required maxLength={200} state={state} defaultValue={question} />
      <FormField name="answer" label="Your answer" multiline required maxLength={MAX_ANSWER_CHARS}
        hint="Write it the way you would tell a customer."
        state={state} defaultValue={answer} />
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" disabled={isPending}>{isPending ? "Saving..." : "Save answer"}</Button>
        <LinkButton href="/dashboard/knowledge" variant="ghost">Cancel</LinkButton>
      </div>
    </form>
  );
}
