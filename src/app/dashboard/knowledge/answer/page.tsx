import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { card, Page } from "@/components/page";
import { requireBusiness } from "@/lib/auth/session";
import { readAnswer } from "@/lib/knowledge/qa";
import { AnswerForm } from "./answer-form";

export const metadata: Metadata = { title: "Add an answer" };

/** Opened with ?id= to edit, or ?question= to fill in a question the bot could not answer. */
export default async function AnswerPage({ searchParams }: PageProps<"/dashboard/knowledge/answer">) {
  const params = await searchParams;
  const { db, business } = await requireBusiness();

  const id = z.uuid().safeParse(params.id).data;
  const existing = id ? await loadAnswer(db, business.id, id) : null;
  if (params.id && !existing) notFound();

  const typed = typeof params.question === "string" ? params.question.slice(0, 200) : "";
  const question = existing?.question ?? typed;

  return (
    <Page
      title={existing ? "Edit your answer" : "Add your own question"}
      back={{ href: "/dashboard/knowledge", label: "My info" }}
    >
      <div className={`${card} p-4 sm:p-6`}>
        <AnswerForm documentId={id} question={question} answer={existing?.answer ?? ""} />
      </div>
    </Page>
  );
}

async function loadAnswer(
  db: Awaited<ReturnType<typeof requireBusiness>>["db"],
  businessId: string,
  id: string,
) {
  const { data } = await db
    .from("documents")
    .select("id, title, chunks(content)")
    .eq("id", id)
    .eq("business_id", businessId)
    .eq("source_type", "qa")
    .maybeSingle();
  if (!data) return null;
  const content = data.chunks[0]?.content;
  return { question: data.title, answer: content ? readAnswer(content) : "" };
}
