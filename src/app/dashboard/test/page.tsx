import type { Metadata } from "next";
import { LinkButton } from "@/components/link-button";
import { EmptyState, Page } from "@/components/page";
import { requireBusiness } from "@/lib/auth/session";
import { countItemsInUse } from "@/lib/knowledge/count";
import { loadFactTopics } from "@/lib/setup/load-topics";
import { testQuestions } from "@/lib/setup/test-questions";
import { PreviewChat } from "./preview-chat";

export const metadata: Metadata = { title: "Test your bot" };

export default async function TestPage() {
  const { db, business } = await requireBusiness();
  const [itemsInUse, topics] = await Promise.all([
    countItemsInUse(db, business.id),
    loadFactTopics(db, business.id, "live"),
  ]);

  return (
    <Page title="Test your bot" intro="Ask what your customers would ask. These test chats are not saved.">
      {itemsInUse > 0 ? (
        <>
          <PreviewChat greeting={business.bot_greeting} suggestions={testQuestions(topics)} />
          {!business.is_live && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-6">
              <p>Happy with the answers?</p>
              <LinkButton href="/dashboard/share" variant="outline">Go live</LinkButton>
            </div>
          )}
        </>
      ) : (
        <EmptyState action={<LinkButton href="/dashboard/setup">Get started</LinkButton>}>
          Your bot has nothing to answer from yet. Give us your website, a photo or a file first.
        </EmptyState>
      )}
    </Page>
  );
}
