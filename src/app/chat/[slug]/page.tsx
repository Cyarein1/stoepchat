import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChatHeader } from "@/components/chat-header";
import { CustomerChat } from "@/components/customer-chat";
import { Notice } from "@/components/notice";
import { publicDetails } from "@/lib/chat/public-business";
import { findChatBusiness } from "@/lib/chat/store";

/** The title shows when an owner shares the link, for example on WhatsApp. */
export async function generateMetadata({ params }: PageProps<"/chat/[slug]">): Promise<Metadata> {
  const business = await findChatBusiness((await params).slug);
  return { title: business ? `Chat with ${business.name}` : "Chat", robots: { index: false } };
}

/** The page behind the shareable link and QR code. */
export default async function ChatPage({ params }: PageProps<"/chat/[slug]">) {
  const { slug } = await params;
  const business = await findChatBusiness(slug);
  if (!business) notFound();

  return (
    <main className="flex flex-1 flex-col">
      <ChatHeader name={business.name} />
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-6">
      {!business.is_live && (
        <Notice>Only you can open this page until you go live. Questions you ask here go to your queue.</Notice>
      )}
      <CustomerChat slug={slug} business={publicDetails(business)} />
      </div>
    </main>
  );
}
