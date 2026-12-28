"use client";

import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { useAction } from "@/components/use-action";
import { approveFacts } from "./actions";

/** Stays in view, because the list above it can be long. */
export function ApproveBar({ canApprove }: { canApprove: boolean }) {
  const { run, isPending, error } = useAction();
  return (
    <div className="sticky bottom-20 z-10 space-y-3 rounded-2xl border bg-card p-3 shadow-lg md:bottom-4">
      {error && <Notice tone="error">{error}</Notice>}
      <Button className="w-full" disabled={!canApprove || isPending} onClick={() => run(approveFacts)}>
        {isPending ? "Teaching your bot..." : "Yes, my bot can use this"}
      </Button>
      {!canApprove && <p className="text-center text-sm text-muted-foreground">Add at least one thing first.</p>}
    </div>
  );
}
