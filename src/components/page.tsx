import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  title: string;
  intro?: ReactNode;
  /** A button beside the heading. */
  action?: ReactNode;
  back?: { href: string; label: string };
  children?: ReactNode;
};

/** The frame of every owner screen: one heading, a short intro, then cards. */
export function Page({ title, intro, action, back, children }: Props) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-8 px-4 py-6 sm:px-8 sm:py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-2">
          {back && (
            <Link href={back.href} className="-ml-1 inline-flex min-h-10 items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline">
              <ChevronLeft aria-hidden className="size-5" /> {back.label}
            </Link>
          )}
          <h1 className="text-3xl font-bold text-balance break-words">{title}</h1>
          {intro && <p className="max-w-prose text-pretty text-muted-foreground">{intro}</p>}
        </div>
        {action}
      </header>
      {children}
    </main>
  );
}

/** A titled part of a screen. The heading also names it for screen readers. */
export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** White box on the tinted page. Lists inside it get a line between items. */
export const card = "rounded-2xl border bg-card";
export const cardList = `${card} divide-y overflow-hidden`;

/** Never a blank screen: says what is missing and offers the next step. */
export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="space-y-4 rounded-2xl border border-dashed border-input/60 bg-card p-6 text-center">
      <p className="text-pretty">{children}</p>
      {action}
    </div>
  );
}
