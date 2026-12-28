import { ChevronRight, Circle, CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LinkButton } from "@/components/link-button";
import { card, cardList, Page, Section } from "@/components/page";
import { requireBusiness } from "@/lib/auth/session";
import { formatDate, today as getToday } from "@/lib/calendar/dates";
import { dayStatus, undecidedHolidays } from "@/lib/calendar/day-status";
import { shortStatus } from "@/lib/calendar/labels";
import { loadCalendar } from "@/lib/calendar/store";
import { customerName, isWhatsApp, type ChatContact } from "@/lib/chat/contact";
import { countItemsInUse } from "@/lib/knowledge/count";
import { buildChecklist, type ChecklistStep } from "@/lib/onboarding/checklist";
import { startOfMonth } from "@/lib/onboarding/month";
import { TodayCard } from "./today-card";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const { db, business } = await requireBusiness();
  const since = startOfMonth().toISOString();
  const countOnly = { count: "exact", head: true } as const;

  const [itemsInUse, answered, passedOn, reviews, waiting, unapproved, calendar] = await Promise.all([
    countItemsInUse(db, business.id),
    // Only real answers have a source. "Let me check with the team" has none.
    db.from("messages").select("id", countOnly).eq("business_id", business.id)
      .eq("role", "bot").or("source_chunk_ids.neq.{},used_calendar.is.true").gte("created_at", since),
    db.from("escalations").select("id", countOnly).eq("business_id", business.id).gte("created_at", since),
    db.from("review_requests").select("id", countOnly).eq("business_id", business.id).gte("sent_at", since),
    // The number, and the first few so the owner can see who is waiting. Oldest first.
    db.from("escalations").select("id, customer_question, conversations (channel, visitor_name, visitor_email, whatsapp_name)", { count: "exact" })
      .eq("business_id", business.id).in("status", ["pending", "expired"]).order("waiting_since").limit(3),
    db.from("documents").select("id", countOnly).eq("business_id", business.id)
      .eq("status", "ready").eq("approved", false).eq("is_set_aside", false),
    loadCalendar(db, business.id),
  ]);
  const failed = [answered, passedOn, reviews, waiting, unapproved].find((result) => result.error);
  if (failed) throw new Error(`Could not load the home page: ${failed.error?.code}`);

  const steps = buildChecklist({ business, itemsInUse });
  const today = dayStatus(getToday(), calendar);
  const isSetUp = steps.every((step) => step.isDone);

  return (
    <Page
      title={business.name}
      intro={business.is_live ? "Your bot is live and answering customers." : "Your bot isn't live yet."}
      action={business.is_live && <LinkButton href="/dashboard/share" variant="outline">Share your bot</LinkButton>}
    >
      {/* A waiting customer matters more than finishing set-up. */}
      <Waiting count={waiting.count ?? 0} questions={waiting.data ?? []} />
      {itemsInUse > 0 && undecidedHolidays(calendar, today.day).length > 0 && (
        <Link href="/dashboard/calendar" className="flex items-center gap-4 rounded-2xl bg-sun p-4 font-semibold hover:bg-[#ffdc5e] sm:p-5">
          <span className="flex-1">Are you open on the next public holiday? Your bot can&apos;t tell customers yet.</span>
          <ChevronRight aria-hidden className="size-6 shrink-0" />
        </Link>
      )}
      {itemsInUse > 0 && (
        <TodayCard day={today.day} date={formatDate(today.day)} status={shortStatus(today)}
          isChanged={today.isChanged} isClosed={today.status === "closed"} />
      )}
      {!isSetUp && <Checklist steps={steps} />}
      {(unapproved.count ?? 0) > 0 && <Unapproved count={unapproved.count ?? 0} />}

      <Section id="month" title="This month">
        <dl className={`${card} grid grid-cols-3 divide-x`}>
          <Total label="Questions answered" value={answered.count ?? 0} />
          <Total label="Passed to you" value={passedOn.count ?? 0} />
          <Total label="Review requests" value={reviews.count ?? 0} />
        </dl>
      </Section>

      <div className="flex flex-wrap gap-2">
        <LinkButton href="/dashboard/test" variant="outline">Test your bot</LinkButton>
        <LinkButton href="/dashboard/conversations" variant="outline">See all chats</LinkButton>
      </div>
    </Page>
  );
}

function Checklist({ steps }: { steps: ChecklistStep[] }) {
  const done = steps.filter((step) => step.isDone).length;
  const next = steps.find((step) => !step.isDone);
  return (
    <section aria-labelledby="setup" className="space-y-3">
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <h2 id="setup" className="text-xl font-semibold">Get set up</h2>
          <span className="text-sm text-muted-foreground">{done} of {steps.length} done</span>
        </div>
        <div aria-hidden className="h-3 overflow-hidden rounded-full bg-secondary">
          <div className="h-full rounded-full bg-primary" style={{ width: `${(done / steps.length) * 100}%` }} />
        </div>
      </div>
      <ol className={cardList}>
        {steps.map((step) => (
          <li key={step.title}>
            <Link
              href={step.href}
              className={`flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-muted ${step === next ? "bg-secondary/60" : ""}`}
            >
              {step.isDone ? (
                <CircleCheck aria-hidden className="size-5 shrink-0 text-primary" />
              ) : (
                <Circle aria-hidden className="size-5 shrink-0 text-muted-foreground" />
              )}
              <span className="flex-1">
                <span className={step.isDone ? "text-muted-foreground" : "font-semibold"}>{step.title}</span>
                <span className="sr-only">{step.isDone ? " (done)" : " (to do)"}</span>
                {!step.isDone && <span className="block text-sm text-pretty text-muted-foreground">{step.hint}</span>}
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

type WaitingQuestion = {
  id: string;
  customer_question: string;
  conversations: Pick<ChatContact, "channel" | "visitor_name" | "visitor_email" | "whatsapp_name">;
};

/** The reason an owner opens the app, so it is the loudest thing on the page. */
function Waiting({ count, questions }: { count: number; questions: WaitingQuestion[] }) {
  if (count === 0) {
    return (
      <p className={`${card} flex items-center gap-3 p-4 sm:p-5`}>
        <CircleCheck aria-hidden className="size-6 shrink-0 text-primary" />
        No questions are waiting for you.
      </p>
    );
  }
  return (
    <section aria-labelledby="waiting" className="overflow-hidden rounded-2xl bg-sun">
      <Link href="/dashboard/questions" className="flex items-center gap-4 p-4 hover:bg-[#ffdc5e] sm:p-5">
        <span className="font-heading text-6xl leading-none font-bold tabular-nums">{count}</span>
        <h2 id="waiting" className="flex-1 text-xl font-semibold text-balance">
          {count === 1 ? "question is waiting for you" : "questions are waiting for you"}
        </h2>
        <ChevronRight aria-hidden className="size-6 shrink-0" />
      </Link>
      <ul className="mx-1 mb-1 divide-y overflow-hidden rounded-[1.1rem] bg-card">
        {questions.map(({ id, customer_question, conversations }) => (
          <li key={id}>
            <Link href={`/dashboard/questions/${id}`} className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-muted">
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 font-semibold break-words">{customer_question}</span>
                <span className="block text-sm text-muted-foreground">{customerName(conversations)}{isWhatsApp(conversations) && ", on WhatsApp"}</span>
              </span>
              {/* Without an email address there is nowhere to send a reply. */}
              <span className="font-semibold text-primary">{conversations.visitor_email || isWhatsApp(conversations) ? "Reply" : "See"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Unapproved({ count }: { count: number }) {
  return (
    <Link href="/dashboard/knowledge#documents" className={`${card} flex min-h-14 items-center gap-3 p-4 font-semibold hover:bg-muted sm:p-5`}>
      <span className="flex-1">
        {count === 1 ? "1 document isn't used yet. Check it?" : `${count} documents aren't used yet. Check them?`}
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </Link>
  );
}

function Total({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse justify-end gap-1 p-3 sm:p-5">
      <dt className="text-sm text-balance text-muted-foreground">{label}</dt>
      <dd className="font-heading text-3xl font-bold tabular-nums">{value}</dd>
    </div>
  );
}
