import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChatHeader } from "@/components/chat-header";
import { CustomerChat } from "@/components/customer-chat";
import { publicDetails } from "@/lib/chat/public-business";
import { findChatBusiness } from "@/lib/chat/store";
import { CloseOnEscape } from "./close-on-escape";

export const metadata: Metadata = { title: "Chat", robots: { index: false } };

/** The chat inside the website widget. widget.js shows it in an iframe. */
export default async function WidgetPage({ params }: PageProps<"/widget/[slug]">) {
  const { slug } = await params;
  const business = await findChatBusiness(slug);
  if (!business) notFound();

  return (
    <main className="flex min-h-dvh flex-col">
      <CloseOnEscape />
      <ChatHeader name={business.name} />
      <div className="flex flex-1 flex-col p-4">
        <CustomerChat slug={slug} business={publicDetails(business)} />
      </div>
    </main>
  );
}
