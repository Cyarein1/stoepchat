import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmButton } from "@/components/confirm-button";
import { Notice } from "@/components/notice";
import { card, cardList, EmptyState, Page, Section } from "@/components/page";
import { requireBusiness } from "@/lib/auth/session";
import { formatTime } from "@/lib/format-time";
import { parseReviewLink } from "@/lib/reviews/link";
import { describeReviewStatus } from "@/lib/reviews/status";
import { eraseCustomer } from "./actions";
import { JobActions } from "./job-actions";
import { JobForm } from "./job-form";

export const metadata: Metadata = { title: "Reviews" };

export default async function JobsPage() {
  const { db, business } = await requireBusiness();
  const [customers, open, done] = await Promise.all([
    db.from("customers").select("id, name, email").eq("business_id", business.id).order("name").limit(500),
    db.from("jobs").select("id, description, customers (name, consent_review_requests, opted_out)")
      .eq("business_id", business.id).eq("status", "open").limit(100),
    db.from("jobs")
      .select("id, description, completed_at, customers (name, opted_out), review_requests (created_at, sent_at, reminder_sent_at)")
      .eq("business_id", business.id).eq("status", "complete")
      .order("completed_at", { ascending: false }).limit(50),
  ]);
  if (customers.error || open.error || done.error) throw new Error("Could not load jobs");

  const googleReviewUrl = business.google_review_url;

  return (
    <Page
      title="Reviews"
      intro="When you mark a job complete, we email the customer to ask for a Google review, and remind them once after 3 days. Everyone who agreed is asked, because Google doesn't allow asking only happy customers."
    >

      {!parseReviewLink(googleReviewUrl) && (
        <Notice>
          Review emails can&apos;t be sent yet.{" "}
          <Link href="/dashboard/settings#google_review_url" className="font-medium text-primary underline underline-offset-4">
            Add your Google review link
          </Link>
        </Notice>
      )}

      <Section id="add" title="Add a job">
        <JobForm customers={customers.data} />
      </Section>

      <Section id="open" title="Open jobs">
        {open.data.length === 0 ? (
          <EmptyState>No open jobs. Add one above, then mark it complete when the work is done.</EmptyState>
        ) : (
          <ul className="space-y-4">
            {open.data.map(({ id, description, customers: customer }) => (
              <li key={id} className={`${card} space-y-3 p-4 sm:p-5`}>
                <div>
                  <p className="font-medium break-words">{description}</p>
                  <p className="text-sm break-words text-muted-foreground">
                    {customer.name}
                    {(customer.opted_out || !customer.consent_review_requests) && ", no review email"}
                  </p>
                </div>
                <JobActions jobId={id} title={description} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {done.data.length > 0 && (
        <Section id="done" title="Completed">
          <ul className={cardList}>
            {done.data.map((job) => (
              <li key={job.id} className="space-y-1 px-4 py-3">
                <p className="font-medium break-words">{job.description}</p>
                <p className="text-sm break-words text-muted-foreground">
                  {job.customers.name}
                  {job.completed_at && `, ${formatTime(job.completed_at)}`}
                </p>
                <p className="text-sm">
                  {describeReviewStatus({
                    request: job.review_requests,
                    hasOptedOut: job.customers.opted_out,
                    googleReviewUrl,
                  })}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {customers.data.length > 0 && (
        <details className={card}>
          <summary className="cursor-pointer px-4 py-3 font-medium">
            Your customers ({customers.data.length})
          </summary>
          <ul className="divide-y border-t">
            {customers.data.map(({ id, name, email }) => (
              <li key={id} className="space-y-2 px-4 py-3">
                <p className="break-words">
                  {name} <span className="text-sm text-muted-foreground">{email}</span>
                </p>
                <ConfirmButton
                  label="Erase details"
                  description={`Erase details of ${name}`}
                  question={`Erase ${name}'s details and jobs for good? They will never get review emails from you again, even if you add them later.`}
                  confirmLabel="Yes, erase"
                  action={eraseCustomer.bind(null, id)}
                />
              </li>
            ))}
          </ul>
        </details>
      )}
    </Page>
  );
}
