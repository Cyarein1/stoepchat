"use client";

import { useState, useTransition } from "react";

type Result = { error?: string } | undefined;

/** Runs a server action from a button: one at a time, with an error to show. */
export function useAction() {
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  function run(action: () => Promise<Result>, onSuccess?: () => void) {
    startTransition(async () => {
      let result: Result;
      try {
        result = await action();
      } catch (problem) {
        // Next.js moves to another page by throwing. That is not an error.
        if (String((problem as { digest?: unknown }).digest).startsWith("NEXT_")) throw problem;
        result = { error: "That didn't work. Please check your internet and try again." };
      }
      setError(result?.error);
      if (!result?.error) onSuccess?.();
    });
  }
  return { run, isPending, error, setError };
}
