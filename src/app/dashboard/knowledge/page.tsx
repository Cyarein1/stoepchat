import { ChevronRight, CirclePlay } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LinkButton } from "@/components/link-button";
import { card, cardList, EmptyState, Page, Section } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { requireBusiness } from "@/lib/auth/session";
import { loadFactTopics, type FactTopic } from "@/lib/setup/load-topics";
import { DocumentActions } from "./document-actions";

export const metadata: Metadata = { title: "My info" };

type Document = { id: string; title: string; source_type: string; status: string; approved: boolean; is_set_aside: boolean };

export default async function KnowledgePage() {
  const { db, business } = await requireBusiness();
  const [topics, { data, error }] = await Promise.all([
    loadFactTopics(db, business.id, "live"),
    db.from("documents").select("id, title, source_type, status, approved, is_set_aside")
      .eq("business_id", business.id).neq("source_type", "facts").order("created_at", { ascending: false }),
  ]);
  if (error) throw new Error(`Could not load documents: ${error.code}`);

  const answers = data.filter(({ source_type }) => source_type === "qa");
  const documents = data.filter(({ source_type }) => source_type === "upload");
  const isStarted = !["collect", "done"].includes(business.setup_step);
  const hasFacts = topics.some(({ facts }) => facts.length > 0);

  return (
    <Page
      title="My info"
      intro="Your bot only answers from what is on this page."
      action={!isStarted && (hasFacts || data.length > 0) && <LinkButton href="/dashboard/setup">Add information</LinkButton>}
    >
      {isStarted && (
        <Link href="/dashboard/setup" className={`${card} flex min-h-14 items-center gap-3 p-4 hover:bg-muted sm:p-5`}>
          <CirclePlay aria-hidden className="size-6 shrink-0 text-primary" />
          <span className="flex-1"><span className="font-semibold">Your set-up isn&apos;t finished.</span> Carry on where you stopped.</span>
          <ChevronRight aria-hidden className="size-5 shrink-0" />
        </Link>
      )}
      {!isStarted && !hasFacts && data.length === 0 && (
        <EmptyState action={<LinkButton href="/dashboard/setup">Get started</LinkButton>}>
          Your bot knows nothing yet. Give us your website, a photo of your price list or a file, and we&apos;ll do the reading.
        </EmptyState>
      )}

      {hasFacts && <Section id="facts" title="What your bot knows"><Topics topics={topics} /></Section>}

      <Section id="answers" title="Your own questions and answers">
        {answers.length > 0 && <DocumentList documents={answers} />}
        <LinkButton href="/dashboard/knowledge/answer" variant="outline" className="w-full sm:w-auto">
          Add a question and answer
        </LinkButton>
      </Section>

      {documents.length > 0 && <Section id="documents" title="Your documents"><DocumentList documents={documents} /></Section>}
    </Page>
  );
}

function Topics({ topics }: { topics: FactTopic[] }) {
  return (
    <ul className={cardList}>
      {topics.map(({ id, title, facts }) => (
        <li key={id}>
          <Link href={`/dashboard/knowledge/facts/${id}`} className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-muted">
            <span className="flex-1 font-semibold">{title}</span>
            <span className="text-sm text-muted-foreground">{countFacts(id, facts.length)}</span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Hours are stored per day, and "8 things" would sound odd for one week. */
function countFacts(topic: string, count: number): string {
  if (count === 0) return "Add";
  if (topic === "hours") return "Added";
  return count === 1 ? "1 thing" : `${count} things`;
}

function DocumentList({ documents }: { documents: Document[] }) {
  return (
    <ul className={cardList}>
      {documents.map((document) => {
        const { id, title, source_type, status, approved } = document;
        const isReady = status === "ready";
        return (
          <li key={id} className="space-y-2 px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              {source_type === "qa" ? (
                <Link href={`/dashboard/knowledge/answer?id=${id}`} className="min-w-0 font-medium break-words underline-offset-4 hover:underline">
                  {title}
                </Link>
              ) : <span className="min-w-0 font-medium break-words">{title}</span>}
              <StatusBadge document={document} />
            </div>
            <DocumentActions documentId={id} title={title} canCheck={isReady && !approved} canStop={isReady && approved} />
          </li>
        );
      })}
    </ul>
  );
}

function StatusBadge({ document: { status, approved, is_set_aside } }: { document: Document }) {
  if (status !== "ready") return <Badge variant="destructive">Couldn&apos;t read</Badge>;
  if (approved) return <Badge variant="secondary">In use</Badge>;
  return is_set_aside ? <Badge variant="outline">Not in use</Badge> : <Badge variant="sun">Not checked yet</Badge>;
}
