import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

type Props = { title: string; intro?: ReactNode; showLogo?: boolean; wide?: boolean; children?: ReactNode };

/** One white card on the tinted page: signing in, setting up, and short messages. */
export function SimplePage({ title, intro, showLogo = true, wide = false, children }: Props) {
  return (
    <main className="flex flex-1 flex-col items-center gap-6 bg-canvas px-4 py-8 sm:py-14">
      {showLogo && <Logo />}
      <div className={cn("w-full space-y-6 rounded-3xl border bg-card p-6 sm:p-8", wide ? "max-w-xl" : "max-w-md")}>
        <header className="space-y-2">
          <h1 className="text-3xl font-bold text-balance break-words">{title}</h1>
          {intro && <div className="text-pretty text-muted-foreground">{intro}</div>}
        </header>
        {children}
      </div>
    </main>
  );
}
