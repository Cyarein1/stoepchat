import "server-only";
import { logError } from "@/lib/alerts/log-error";
import { sendEmail } from "@/lib/email/send";
import { getAppEnv } from "@/lib/env/server";
import { emailKey, isWithinLimit } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { ReviewDependencies, ReviewEmailKind } from "./workflow";

const sentColumn = { request: "sent_at", reminder: "reminder_sent_at" } as const;

const setSent = (kind: ReviewEmailKind, value: string | null) =>
  kind === "request" ? { sent_at: value } : { reminder_sent_at: value };

/** Uses the admin client, because owners may not touch review requests at all. */
export function reviewDependencies(): ReviewDependencies {
  const db = createSupabaseAdminClient();
  return {
    sendEmail,
    appUrl: getAppEnv().APP_URL,

    async load(id) {
      const { data, error } = await db
        .from("review_requests")
        .select(
          `id, opt_out_token, created_at, sent_at, reminder_sent_at,
           customers (name, email, consent_review_requests, opted_out,
             businesses (id, name, phone, hours, email, google_review_url))`,
        )
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(`Could not load review request: ${error.code}`);
      if (!data) return null;

      const { businesses: business, ...customer } = data.customers;
      return {
        id: data.id,
        optOutToken: data.opt_out_token,
        createdAt: data.created_at,
        sentAt: data.sent_at,
        reminderSentAt: data.reminder_sent_at,
        customer: {
          name: customer.name,
          email: customer.email,
          hasConsent: customer.consent_review_requests,
          hasOptedOut: customer.opted_out,
        },
        business: {
          id: business.id,
          name: business.name,
          phone: business.phone,
          hours: business.hours,
          email: business.email,
          googleReviewUrl: business.google_review_url,
        },
      };
    },

    async claim(id, kind) {
      const { data, error } = await db
        .from("review_requests")
        .update(setSent(kind, new Date().toISOString()))
        .eq("id", id)
        .is(sentColumn[kind], null)
        .select("id");
      if (error) throw new Error(`Could not claim review request: ${error.code}`);
      return data.length === 1;
    },

    async release(id, kind) {
      const { error } = await db.from("review_requests").update(setSent(kind, null)).eq("id", id);
      if (error) logError("release_review_request_failed", { id, code: error.code });
    },

    async isWithinLimits({ business, customer }) {
      return (
        (await isWithinLimit("reviewBusiness", business.id)) &&
        (await isWithinLimit("reviewAddress", emailKey(customer.email.toLowerCase())))
      );
    },
  };
}
