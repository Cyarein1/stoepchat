"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { setLive } from "./actions";

export function LiveButton({ isLive }: { isLive: boolean }) {
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  function change() {
    startTransition(async () => {
      try {
        setError((await setLive(!isLive)).error);
      } catch {
        setError("That didn't work. Please check your internet and try again.");
      }
    });
  }

  return (
    <div className="space-y-2">
      <Button variant={isLive ? "outline" : "default"} disabled={isPending} onClick={change}>
        {isPending ? "One moment..." : isLive ? "Take offline" : "Go live"}
      </Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
