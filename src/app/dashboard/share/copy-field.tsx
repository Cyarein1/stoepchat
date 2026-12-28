"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/** Text with a Copy button. Tapping the text selects it, in case copying is blocked. */
export function CopyField({ label, text }: { label: string; text: string }) {
  const [message, setMessage] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Copied");
    } catch {
      setMessage("Press and hold the text to copy it.");
    }
  }

  return (
    <div className="space-y-2">
      <code className="block rounded-xl border bg-card p-4 text-sm break-all select-all">{text}</code>
      <div className="flex items-center gap-3">
        <Button variant="outline" aria-label={`Copy ${label}`} onClick={copy}>Copy</Button>
        <span role="status" className="text-sm text-muted-foreground">{message}</span>
      </div>
    </div>
  );
}
