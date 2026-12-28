"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { completeJob, deleteJob } from "./actions";

export function JobActions({ jobId, title }: { jobId: string; title: string }) {
  const [isPending, startTransition] = useTransition();
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string>();

  function run(action: (id: string) => Promise<{ error?: string }>) {
    startTransition(async () => {
      try {
        setError((await action(jobId)).error);
      } catch {
        setError("That didn't work. Please check your internet and try again.");
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {isConfirming ? (
        <>
          <span className="text-sm">Delete this job?</span>
          <Button size="sm" variant="destructive" disabled={isPending} onClick={() => run(deleteJob)}>
            {isPending ? "Deleting..." : "Yes, delete"}
          </Button>
          <Button size="sm" variant="ghost" disabled={isPending} onClick={() => setIsConfirming(false)}>
            Keep it
          </Button>
        </>
      ) : (
        <>
          <Button disabled={isPending} aria-label={`Mark complete: ${title}`} onClick={() => run(completeJob)}>
            {isPending ? "Saving..." : "Mark complete"}
          </Button>
          <Button variant="ghost" disabled={isPending} aria-label={`Delete: ${title}`} onClick={() => setIsConfirming(true)}>
            Delete
          </Button>
        </>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
