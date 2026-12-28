import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SimplePage } from "@/components/simple-page";
import { findBusiness } from "@/lib/auth/session";
import { hasAgreed } from "@/lib/terms";
import { AgreeForm } from "./agree-form";

export const metadata: Metadata = { title: "Our terms" };

/** For owners who joined before these terms, or before they last changed. */
export default async function AgreePage() {
  const business = await findBusiness();
  if (!business) redirect("/onboarding");
  if (hasAgreed(business)) redirect("/dashboard");

  return (
    <SimplePage wide title={business.terms_version ? "Our terms have changed" : "Please read our terms"}
      intro="They say what you can expect from us, what we ask of you, and how we look after your customers' information. Your bot keeps working in the meantime.">
      <AgreeForm />
      <Link href="/delete-account" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">
        I don&apos;t agree. Delete my account
      </Link>
    </SimplePage>
  );
}
