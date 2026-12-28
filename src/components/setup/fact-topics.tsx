"use client";

import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { deleteFact, saveFact, saveHours } from "@/app/dashboard/setup/actions";
import { Notice } from "@/components/notice";
import { card, cardList, Section } from "@/components/page";
import { WeekEditor } from "@/components/setup/week-editor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/components/use-action";
import type { Where } from "@/lib/setup/edit-facts";
import { parseDay, summariseDays, type WeekHours } from "@/lib/setup/hours";
import type { FactTopic, ShownFact } from "@/lib/setup/load-topics";

type Props = { topics: FactTopic[]; where: Where; problems?: { id: string; title: string; problem: string | null }[] };

/** What the bot knows, topic by topic. Used before approval and for later changes. */
export function FactTopics({ topics, where, problems = [] }: Props) {
  const filled = topics.filter(({ facts }) => facts.length > 0);
  const empty = topics.filter(({ facts }) => facts.length === 0);
  // After adding one flyer, the owner should not have to search for what changed.
  const changed = filled.filter(({ facts }) => facts.some(({ isNew }) => isNew));
  const unchanged = changed.length > 0 ? filled.filter((topic) => !changed.includes(topic)) : [];
  return (
    <>
      {problems.length > 0 && (
        <Notice tone="error">
          {problems.map(({ id, title, problem }) => <p key={id} className="break-words"><strong>{title}:</strong> {problem}</p>)}
        </Notice>
      )}
      {(changed.length > 0 ? changed : filled).map((topic) => <Topic key={topic.id} topic={topic} where={where} />)}
      {unchanged.length > 0 && (
        <details className="space-y-8">
          <summary className="min-h-10 cursor-pointer rounded font-semibold text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            Everything else your bot knows
          </summary>
          {unchanged.map((topic) => <Topic key={topic.id} topic={topic} where={where} />)}
        </details>
      )}
      {empty.length > 0 && (
        <Section id="missing" title={filled.length > 0 ? "Nothing about these yet" : "Nothing here yet"}>
          <p className="text-pretty text-muted-foreground">Your bot passes these questions on to you.</p>
          <div className="space-y-2">
            {empty.map((topic) => <AddFact key={topic.id} topic={topic} where={where} label={topic.title} />)}
          </div>
        </Section>
      )}
    </>
  );
}

function Topic({ topic, where }: { topic: FactTopic; where: Where }) {
  const content = topic.id === "hours" ? <Hours facts={topic.facts} where={where} /> : (
    <>
      <ul className={cardList}>
        {topic.facts.map((fact) => <FactRow key={fact.id} fact={fact} topic={topic} where={where} />)}
      </ul>
      <AddFact topic={topic} where={where} label="Add something" />
    </>
  );
  // The live page is about one topic, and its title already says which.
  if (where === "live") return <div className="space-y-3">{content}</div>;
  return <Section id={topic.id} title={topic.title}>{content}</Section>;
}

function FactRow({ fact, topic, where }: { fact: ShownFact; topic: FactTopic; where: Where }) {
  const [isEditing, setIsEditing] = useState(false);
  if (isEditing) {
    return <li className="p-4"><FactForm fact={fact} topic={topic} where={where} onDone={() => setIsEditing(false)} /></li>;
  }
  return (
    <li className="flex items-start gap-2 py-2 pr-1 pl-4">
      <div className="min-w-0 flex-1 space-y-0.5 py-1">
        <p className="text-sm break-words text-muted-foreground">
          {fact.name} {fact.isNew && <Badge variant="secondary">New</Badge>}
        </p>
        <p className="font-semibold break-words whitespace-pre-line">{fact.value}</p>
        <Source source={fact.source} quote={fact.quote} />
      </div>
      <Button size="icon" variant="ghost" aria-label={`Change ${fact.name}`} onClick={() => setIsEditing(true)}>
        <Pencil aria-hidden />
      </Button>
    </li>
  );
}

function Source({ source, quote }: { source: string; quote: string | null }) {
  if (!quote) return <p className="text-sm break-words text-muted-foreground">{source}</p>;
  return (
    <details className="text-sm text-muted-foreground">
      <summary className="cursor-pointer rounded break-words outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        From: {source}
      </summary>
      <p className="mt-1 border-l-2 pl-3 break-words">“{quote}”</p>
    </details>
  );
}

function AddFact({ topic, where, label }: { topic: FactTopic; where: Where; label: string }) {
  const [isOpen, setIsOpen] = useState(false);
  if (isOpen) {
    return (
      <div className={`${card} p-4`}>
        {topic.id === "hours"
          ? <HoursForm facts={[]} where={where} onDone={() => setIsOpen(false)} />
          : <FactForm topic={topic} where={where} onDone={() => setIsOpen(false)} />}
      </div>
    );
  }
  return (
    <Button size="sm" variant="outline" className="mr-2" onClick={() => setIsOpen(true)}>
      <Plus aria-hidden /> {label}
    </Button>
  );
}

type FormProps = { fact?: ShownFact; topic: FactTopic; where: Where; onDone: () => void };

function FactForm({ fact, topic, where, onDone }: FormProps) {
  const { run, isPending, error } = useAction();
  const [name, setName] = useState(fact?.name ?? "");
  const [value, setValue] = useState(fact?.value ?? "");
  const id = fact?.id ?? topic.id;

  return (
    <form className="space-y-3" onSubmit={(event) => {
      event.preventDefault();
      run(() => saveFact({ id: fact?.id, topic: topic.id, name, value }, where), onDone);
    }}>
      <div className="space-y-1">
        <Label htmlFor={`name-${id}`}>What is it about?</Label>
        <Input id={`name-${id}`} required maxLength={200} value={name} onChange={(event) => setName(event.target.value)} />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`value-${id}`}>What should your bot say?</Label>
        <Textarea id={`value-${id}`} className="min-h-20" required maxLength={1000} value={value} onChange={(event) => setValue(event.target.value)} />
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={isPending}>{isPending ? "Saving..." : "Save"}</Button>
        <Button size="sm" variant="ghost" disabled={isPending} onClick={onDone}>Cancel</Button>
        {fact && (
          <Button size="sm" variant="destructive" className="ml-auto" disabled={isPending}
            onClick={() => run(() => deleteFact({ id: fact.id, topic: topic.id }, where))}>
            Remove
          </Button>
        )}
      </div>
    </form>
  );
}

type HoursProps = { facts: ShownFact[]; where: Where };

function Hours({ facts, where }: HoursProps) {
  const [isEditing, setIsEditing] = useState(false);
  if (isEditing) return <div className={`${card} p-4`}><HoursForm facts={facts} where={where} onDone={() => setIsEditing(false)} /></div>;

  const sources = [...new Set(facts.map(({ source, quote }) => (quote ? `From: ${source}` : source)))];
  return (
    <div className={`${card} flex items-start gap-2 py-2 pr-1 pl-4`}>
      <dl className="min-w-0 flex-1 space-y-1 py-1">
        {summariseDays(facts).map(({ days, value }) => (
          <div key={days} className="flex flex-wrap justify-between gap-x-4">
            <dt className="text-muted-foreground">{days}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
        {sources.map((source) => <dd key={source} className="text-sm break-words text-muted-foreground">{source}</dd>)}
      </dl>
      <Button size="icon" variant="ghost" aria-label="Change your opening hours" onClick={() => setIsEditing(true)}>
        <Pencil aria-hidden />
      </Button>
    </div>
  );
}

function HoursForm({ facts, where, onDone }: HoursProps & { onDone: () => void }) {
  const { run, isPending, error } = useAction();
  const initial: WeekHours = Object.fromEntries(facts.map(({ name, value }) => [name, parseDay(value)]));
  return (
    <fieldset disabled={isPending} className="space-y-3">
      <legend className="sr-only">Opening hours</legend>
      <WeekEditor initial={initial} submitLabel={isPending ? "Saving..." : "Save"} onCancel={onDone}
        onSave={(week) => run(() => saveHours(week, where), onDone)} />
      {error && <Notice tone="error">{error}</Notice>}
    </fieldset>
  );
}
