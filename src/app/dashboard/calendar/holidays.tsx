"use client";

import { LinkButton } from "@/components/link-button";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { useAction } from "@/components/use-action";
import { changeDays, closeOnHolidays } from "./actions";

type Props = { holidays: { day: string; date: string; name: string }[] };

/** Yellow, because the bot cannot answer about these days until the owner decides. */
export function UndecidedHolidays({ holidays }: Props) {
  const { run, isPending, error } = useAction();
  return (
    <section aria-labelledby="holidays" className="overflow-hidden rounded-2xl bg-sun">
      <div className="space-y-3 p-4 sm:p-5">
        <h2 id="holidays" className="text-xl font-semibold">Are you open on public holidays?</h2>
        <Button disabled={isPending} onClick={() => run(closeOnHolidays)}>Closed on all of them</Button>
      </div>
      <ul className="mx-1 mb-1 divide-y overflow-hidden rounded-[1.1rem] bg-card">
        {holidays.map(({ day, date, name }) => (
          <li key={day} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <span>
              <span className="block font-semibold">{name}</span>
              <span className="block text-sm text-muted-foreground">{date}</span>
            </span>
            <span className="flex gap-2">
              <Button size="sm" variant="outline" disabled={isPending} aria-label={`Closed on ${name}`}
                onClick={() => run(() => changeDays({ first: day, last: day, status: "closed" }))}>Closed</Button>
              <LinkButton size="sm" variant="outline" scroll={false} aria-label={`Open on ${name}`}
                href={`/dashboard/calendar?month=${day.slice(0, 7)}&day=${day}`}>Open</LinkButton>
            </span>
          </li>
        ))}
      </ul>
      {error && <div className="p-1"><Notice tone="error">{error}</Notice></div>}
    </section>
  );
}
