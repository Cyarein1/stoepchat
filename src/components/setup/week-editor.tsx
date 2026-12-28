"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { days, type Day, type DayHours, type WeekHours } from "@/lib/setup/hours";

const weekdays = days.slice(0, 5);
const OPEN = { opens: "08:00", closes: "17:00" };

type Props = { initial: WeekHours; submitLabel: string; onSave: (week: WeekHours) => void; onCancel?: () => void };

/** Weekdays share one row until the owner says they differ. */
export function WeekEditor({ initial, submitLabel, onSave, onCancel }: Props) {
  const [week, setWeek] = useState(initial);
  const [isSplit, setIsSplit] = useState(() =>
    weekdays.some((day) => JSON.stringify(initial[day]) !== JSON.stringify(initial.Monday)));
  const rows: { label: string; days: readonly Day[] }[] = [
    ...(isSplit ? weekdays.map((day) => ({ label: day, days: [day] })) : [{ label: "Monday to Friday", days: weekdays }]),
    ...days.slice(5).map((day) => ({ label: day, days: [day] })),
  ];
  const set = (changed: readonly Day[], value: DayHours | undefined) =>
    setWeek((old) => ({ ...old, ...Object.fromEntries(changed.map((day) => [day, value])) }));
  // Days without an answer are left out: "we don't know" is not the same as closed.
  const known = Object.fromEntries(Object.entries(week).filter(([, value]) => value !== undefined)) as WeekHours;

  return (
    <div className="space-y-4">
      <div className="divide-y">
        {rows.map((row) => (
          <div key={row.label} className="py-3 first:pt-0">
            <DayEditor label={row.label} value={week[row.days[0]]} onChange={(value) => set(row.days, value)} />
          </div>
        ))}
      </div>
      {!isSplit && (
        <Button size="sm" variant="ghost" className="-ml-3" onClick={() => setIsSplit(true)}>Weekdays differ</Button>
      )}
      <div className="flex gap-2">
        <Button disabled={Object.keys(known).length === 0} onClick={() => onSave(known)}>{submitLabel}</Button>
        {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
      </div>
    </div>
  );
}

type DayProps = { label: string; value: DayHours | undefined; onChange: (value: DayHours | undefined) => void };

export function DayEditor({ label, value, onChange }: DayProps) {
  const choice = value === undefined ? undefined : value === null ? "Closed" : "Open";
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 font-semibold">{label}</legend>
      <div className="flex flex-wrap items-center gap-2">
        {(["Open", "Closed"] as const).map((option) => (
          <Button key={option} size="sm" variant={choice === option ? "default" : "outline"} aria-pressed={choice === option}
            onClick={() => onChange(choice === option ? undefined : option === "Open" ? OPEN : null)}>
            {option}
          </Button>
        ))}
        {value && (
          <span className="flex items-center gap-2">
            <Input type="time" required aria-label={`${label}, opens at`} className="h-10 w-28 px-2" value={value.opens}
              onChange={(event) => onChange({ ...value, opens: event.target.value })} />
            to
            <Input type="time" required aria-label={`${label}, closes at`} className="h-10 w-28 px-2" value={value.closes}
              onChange={(event) => onChange({ ...value, closes: event.target.value })} />
          </span>
        )}
      </div>
    </fieldset>
  );
}
