import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = { from?: string; className?: string; children: ReactNode };

/** One chat message. React escapes the text, so it is never treated as HTML. */
export function ChatBubble({ from = "Bot", className, children }: Props) {
  const isCustomer = from === "You";
  return (
    <p
      className={cn(
        "w-fit max-w-[85%] rounded-2xl px-4 py-2.5 break-words whitespace-pre-line",
        isCustomer
          ? "ml-auto rounded-br-sm bg-primary text-primary-foreground"
          : "rounded-bl-sm bg-muted",
        className,
      )}
    >
      <span className="sr-only">{from}: </span>
      {children}
    </p>
  );
}
