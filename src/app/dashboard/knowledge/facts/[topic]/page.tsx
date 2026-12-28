import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LinkButton } from "@/components/link-button";
import { Page } from "@/components/page";
import { FactTopics } from "@/components/setup/fact-topics";
import { requireBusiness } from "@/lib/auth/session";
import { loadFactTopics } from "@/lib/setup/load-topics";
import { topicTitle } from "@/lib/setup/topics";

export const metadata: Metadata = { title: "What your bot knows" };

export default async function TopicPage({ params }: PageProps<"/dashboard/knowledge/facts/[topic]">) {
  const { topic: id } = await params;
  const { db, business } = await requireBusiness();
  const topic = (await loadFactTopics(db, business.id, "live")).find((item) => item.id === id);
  if (!topic) notFound();

  return (
    <Page
      title={topicTitle(id)}
      intro="Changes here are used right away."
      back={{ href: "/dashboard/knowledge", label: "My info" }}
      action={<LinkButton href="/dashboard/test" variant="outline">Test your bot</LinkButton>}
    >
      <FactTopics topics={[topic]} where="live" />
    </Page>
  );
}
