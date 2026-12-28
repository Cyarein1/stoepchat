import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A short message. Errors are announced at once, other messages politely. */
export function Notice({ tone = "info", children }: { tone?: "info" | "error"; children: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-2xl border p-4 text-pretty",
        tone === "error"
          ? "border-destructive/30 bg-destructive/5 text-destructive"
          : "border-primary/20 bg-secondary",
      )}
    >
      {children}
    </div>
  );
}
