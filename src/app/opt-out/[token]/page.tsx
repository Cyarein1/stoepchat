import type { Metadata } from "next";
import { SimplePage } from "@/components/simple-page";
import { Button } from "@/components/ui/button";
import { findOptOut } from "@/lib/reviews/opt-out";
import { stopReviewEmails } from "./actions";

export const metadata: Metadata = {
  title: "Stop review emails",
  robots: { index: false },
  // The address of this page is the customer's private key to it.
  referrer: "no-referrer",
};

/** Opened from a review email. Opening it changes nothing; the button does. */
export default async function OptOutPage({ params }: PageProps<"/opt-out/[token]">) {
  const { token } = await params;
  const found = await findOptOut(token);

  if (!found) {
    return (
      <Message title="We couldn't find that link">
        Please open the link from your email again, and check that all of it was copied. If the
        business has erased your details, you won&apos;t get any more review emails from them.
      </Message>
    );
  }
  if (found.hasOptedOut) {
    return (
      <Message title="You won't get any more">
        {found.businessName} can&apos;t send you review emails anymore.
      </Message>
    );
  }
  return (
    <Message title={`Stop review emails from ${found.businessName}?`}>
      You won&apos;t be asked for a review again.
      <form action={stopReviewEmails.bind(null, token)} className="mt-6">
        <Button type="submit">Stop these emails</Button>
      </form>
    </Message>
  );
}

/** Customers see this, so it carries no branding of ours. */
function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return <SimplePage showLogo={false} title={title} intro={children} />;
}
