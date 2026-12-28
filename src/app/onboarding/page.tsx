import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SimplePage } from "@/components/simple-page";
import { signOut } from "@/app/login/actions";
import { legalLink } from "@/components/legal";
import { Button } from "@/components/ui/button";
import { findBusiness, requireOwner } from "@/lib/auth/session";
import { getOperator } from "@/lib/get-operator";
import { NameForm } from "./name-form";

export const metadata: Metadata = { title: "Set up your business" };

export default async function OnboardingPage() {
  if (await findBusiness()) redirect("/dashboard");
  const { db, email } = await requireOwner();
  const { data: isInvited, error } = await db.rpc("may_start_business");
  if (error) throw new Error(`Could not check the invitation: ${error.code}`);
  if (!isInvited) return <NotInvited email={email} />;

  return (
    <SimplePage wide title="What is your business called?" intro="Next, we'll learn the rest from your website, photos or files.">
      <NameForm />
    </SimplePage>
  );
}

/** For somebody whose invitation was withdrawn, or who signed in without one. */
function NotInvited({ email }: { email?: string }) {
  const operator = getOperator();
  return (
    <SimplePage title="You need an invitation" intro="Starting a new business is by invitation for now.">
      <p className="text-pretty">
        {email ? <>You are signed in as <span className="font-medium wrap-break-word">{email}</span>. </> : null}
        Used another address before? Sign out and use that one. Otherwise, ask for an invitation at{" "}
        <a href={`mailto:${operator.email}`} className={legalLink}>{operator.email}</a>.
      </p>
      <form action={signOut}><Button type="submit" className="w-full">Sign out</Button></form>
      <Link href="/delete-account" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">
        Delete this account
      </Link>
    </SimplePage>
  );
}
