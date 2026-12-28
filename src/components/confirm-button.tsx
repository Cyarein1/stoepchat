"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";

type Props = {
  label: string;
  /** For screen readers, when several buttons on a page say the same. */
  description?: string;
  question: string;
  confirmLabel: string;
  action: () => Promise<{ error?: string }>;
};

/** For things that cannot be undone: asks once more before doing it. */
export function ConfirmButton({ label, description, question, confirmLabel, action }: Props) {
  const [isAsking, setIsAsking] = useState(false);
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  function confirm() {
    startTransition(async () => {
      try {
        const result = await action();
        setError(result?.error);
      } catch {
        setError("That didn't work. Please check your internet and try again.");
      }
    });
  }

  if (!isAsking) {
    return (
      <Button size="sm" variant="ghost" aria-label={description} onClick={() => setIsAsking(true)}>
        {label}
      </Button>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-sm text-pretty">{question}</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="destructive" disabled={isPending} onClick={confirm}>
          {isPending ? "One moment..." : confirmLabel}
        </Button>
        <Button size="sm" variant="ghost" disabled={isPending} onClick={() => setIsAsking(false)}>
          Keep it
        </Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
