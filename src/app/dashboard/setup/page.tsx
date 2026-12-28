import type { Metadata } from "next";
import { ConfirmButton } from "@/components/confirm-button";
import { Page } from "@/components/page";
import { requireBusiness } from "@/lib/auth/session";
import { FactTopics } from "@/components/setup/fact-topics";
import { loadFactTopics } from "@/lib/setup/load-topics";
import { canAllBeRight, type Question } from "@/lib/setup/questions";
import { findTopic } from "@/lib/setup/topics";
import { check, listSources, type SetupStep } from "@/lib/setup/workflow";
import { restartSetup } from "./actions";
import { ApproveBar } from "./approve-bar";
import { Collect } from "./collect";
import { QuestionCard } from "./question-card";
import { Reading } from "./reading";

export const metadata: Metadata = { title: "Set up your bot" };
/** Reading a long price list can take more than a minute. */
export const maxDuration = 300;

type Owner = Awaited<ReturnType<typeof requireBusiness>>;

export default async function SetupPage() {
  const owner = await requireBusiness();
  switch (owner.business.setup_step as SetupStep) {
    case "reading": return <ReadingStep {...owner} />;
    case "questions": return <QuestionsStep {...owner} />;
    case "check": return <CheckStep {...owner} />;
    default: return <CollectStep {...owner} />;
  }
}

async function CollectStep({ db, business }: Owner) {
  const isFirst = business.setup_step !== "done";
  return (
    <Page
      title={isFirst ? "Give us what you have" : "Add more information"}
      intro={isFirst
        ? "We'll read it, work out what your business is about, and ask only what's missing. Nothing is used until you've checked it."
        : "We'll compare it with what your bot already knows. Nothing changes until you've checked it."}
    >
      <Collect sources={await listSources(db, business.id)} isFirst={isFirst} />
    </Page>
  );
}

async function ReadingStep({ db, business }: Owner) {
  return (
    <Page title="Reading your information" intro="This usually takes less than a minute. You can close this page and carry on later.">
      <Reading initial={await listSources(db, business.id)} />
      <StartOver />
    </Page>
  );
}

async function QuestionsStep({ db, business }: Owner) {
  const questions = check(await db.from("setup_questions").select("*")
    .eq("business_id", business.id).order("position").order("created_at"));
  const next = questions.find(({ status }) => status === "open");
  if (!next) return <CheckStep db={db} business={business} />;

  const { kind, topic, question, hint, options, parts } = next as unknown as Question;
  const done = questions.filter(({ status }) => status !== "open").length;
  return (
    <Page title="A few questions">
      <QuestionCard
        key={next.id}
        id={next.id}
        number={done + 1}
        total={questions.length}
        question={question}
        hint={hint}
        kind={kind}
        isHours={topic === "hours"}
        canSplit={parts.length > 0}
        canKeepAll={canAllBeRight({ kind, topic })}
        placeholder={findTopic(topic)?.ask === question ? findTopic(topic)?.placeholder : undefined}
        options={options.map(({ label, detail }) => ({ label, detail }))}
      />
      <StartOver />
    </Page>
  );
}

async function CheckStep({ db, business }: Owner) {
  const [topics, sources] = await Promise.all([loadFactTopics(db, business.id, "check"), listSources(db, business.id)]);
  const hasFacts = topics.some(({ facts }) => facts.length > 0);
  return (
    <Page
      title="Is this right?"
      intro="This is what your bot will tell customers. Tap anything to change it."
    >
      <FactTopics topics={topics} where="check" problems={sources.filter(({ status }) => status === "failed")} />
      <ApproveBar canApprove={hasFacts} />
      <StartOver />
    </Page>
  );
}

function StartOver() {
  return (
    <ConfirmButton
      label="Start over"
      question="This forgets everything from this set-up that you haven't approved. What your bot already uses stays."
      confirmLabel="Yes, start over"
      action={restartSetup}
    />
  );
}
