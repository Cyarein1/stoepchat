import type { Metadata } from "next";
import Link from "next/link";
import { legalLink } from "@/components/legal";
import { BusinessForm } from "@/components/business-form";
import { LinkButton } from "@/components/link-button";
import { card, Page, Section } from "@/components/page";
import { isOperator, requireBusiness } from "@/lib/auth/session";
import { updateBusiness } from "./actions";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { business } = await requireBusiness();
  const { name, description, hours, phone, email, escalation_email, google_review_url, bot_greeting } = business;

  return (
    <Page title="Settings">
      <div className={`${card} p-4 sm:p-6`}>
      <BusinessForm
        action={updateBusiness}
        submitLabel="Save"
        business={{ name, description, hours, phone, email, escalation_email, google_review_url, bot_greeting }}
      />
      </div>
      {(await isOperator()) && (
        <Section id="invitations" title="Invitations">
          <div className={`${card} space-y-4 p-4 sm:p-6`}>
            <p>You run this app. Choose who can start a new business.</p>
            <LinkButton href="/dashboard/invitations" variant="outline">Manage invitations</LinkButton>
          </div>
        </Section>
      )}
      <Section id="account" title="Your account">
        <div className={`${card} space-y-4 p-4 sm:p-6`}>
          <p className="text-pretty">
            Read our <Link href="/terms" className={legalLink}>terms</Link> and how we{" "}
            <Link href="/privacy" className={legalLink}>handle information</Link>.
          </p>
          <LinkButton href="/delete-account" variant="outline">Delete my account</LinkButton>
        </div>
      </Section>
    </Page>
  );
}
