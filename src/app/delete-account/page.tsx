import type { Metadata } from "next";
import { LinkButton } from "@/components/link-button";
import { List } from "@/components/legal";
import { SimplePage } from "@/components/simple-page";
import { findBusiness } from "@/lib/auth/session";
import { DeleteForm } from "./delete-form";

export const metadata: Metadata = { title: "Delete your account" };

/** Outside the dashboard, so it also works for somebody who never agreed to the terms. */
export default async function DeleteAccountPage() {
  const business = await findBusiness();
  return (
    <SimplePage wide title="Delete your account" intro="This happens at once and cannot be undone.">
      {business && (
        <div className="space-y-2">
          <p className="font-medium">For {business.name}, this deletes:</p>
          <List>
            <li>your bot, its link, its QR code and the chat on your website</li>
            <li>everything it knows, with your documents and photos</li>
            <li>all chats, questions and customers&apos; contact details</li>
            <li>your customers, jobs and review requests</li>
          </List>
          <p>Customers who are still waiting get no reply. Answer them first if you can.</p>
        </div>
      )}
      <DeleteForm />
      <LinkButton href={business ? "/dashboard/settings" : "/onboarding"} variant="outline" className="w-full">Keep my account</LinkButton>
    </SimplePage>
  );
}
