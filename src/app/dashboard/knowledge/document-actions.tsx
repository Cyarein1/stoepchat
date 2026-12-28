"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAction } from "@/components/use-action";
import { checkDocument, deleteDocument, stopUsingDocument } from "./actions";

type Props = { documentId: string; title: string; canCheck?: boolean; canStop?: boolean };

export function DocumentActions({ documentId, title, canCheck, canStop }: Props) {
  const { run, isPending, error } = useAction();
  const [isConfirming, setIsConfirming] = useState(false);

  if (isConfirming) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm">Delete this for good?</span>
        <Button size="sm" variant="destructive" disabled={isPending} onClick={() => run(() => deleteDocument(documentId))}>
          {isPending ? "Deleting..." : "Yes, delete"}
        </Button>
        <Button size="sm" variant="ghost" disabled={isPending} onClick={() => setIsConfirming(false)}>
          Keep it
        </Button>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canCheck && (
        <Button size="sm" variant="outline" disabled={isPending} aria-label={`Check and use ${title}`} onClick={() => run(() => checkDocument(documentId))}>
          Check and use
        </Button>
      )}
      {canStop && (
        <Button size="sm" variant="outline" disabled={isPending} aria-label={`Stop using ${title}`} onClick={() => run(() => stopUsingDocument(documentId))}>
          Stop using
        </Button>
      )}
      {/* On its own, its text lines up with the title above. */}
      <Button size="sm" variant="ghost" className="first:-ml-3" disabled={isPending} aria-label={`Delete ${title}`} onClick={() => setIsConfirming(true)}>
        Delete
      </Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
