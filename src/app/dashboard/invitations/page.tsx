import type { Metadata } from "next";
import { ConfirmButton } from "@/components/confirm-button";
import { card, cardList, EmptyState, Page, Section } from "@/components/page";
import { listInvitations } from "@/lib/accounts/invitations";
import { requireOperator } from "@/lib/auth/session";
import { getAppEnv } from "@/lib/env/server";
import { withdrawInvitation } from "./actions";
import { InviteForm } from "./invite-form";

export const metadata: Metadata = { title: "Invitations" };

/** Only for the person who runs the app. Everybody else gets "page not found". */
export default async function InvitationsPage() {
  await requireOperator();
  const invitations = await listInvitations();
  return (
    <Page title="Invitations" back={{ href: "/dashboard/settings", label: "Settings" }}
      intro="Only people on this list can start a new business. Everybody they serve can chat to their bot without one.">
      <div className={`${card} space-y-4 p-4 sm:p-6`}>
        <InviteForm />
        <p className="text-sm text-pretty text-muted-foreground">
          We don&apos;t email them. Send them this link yourself, and ask them to sign in with the same email
          address: <span className="font-medium break-all text-foreground">{getAppEnv().APP_URL}/login</span>
        </p>
      </div>
      <Section id="invited" title={`Invited (${invitations.length})`}>
        {invitations.length === 0 ? <EmptyState>Nobody is invited yet. Add the first email address above.</EmptyState> : (
          <ul className={cardList}>
            {invitations.map(({ email, created_at }) => (
              <li key={email} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <span className="min-w-0">
                  <span className="block font-medium break-all">{email}</span>
                  <span className="block text-sm text-muted-foreground">
                    Since {new Date(created_at).toLocaleDateString("en-ZA", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Johannesburg" })}
                  </span>
                </span>
                <ConfirmButton label="Remove" description={`Remove ${email}`} confirmLabel="Remove"
                  question="They can't start a new business after this. A business they already have stays as it is."
                  action={withdrawInvitation.bind(null, email)} />
              </li>
            ))}
          </ul>
        )}
      </Section>
    </Page>
  );
}
