type Setup = {
  business: {
    description: string | null;
    hours: string | null;
    phone: string | null;
    email: string | null;
    google_review_url: string | null;
    bot_tested_at: string | null;
    is_live: boolean;
    setup_step: string;
  };
  /** Approved answers and documents the bot can use. */
  itemsInUse: number;
};

export type ChecklistStep = { title: string; hint: string; href: string; isDone: boolean };

/** The steps after signing up. Worked out from real data, so it is never wrong. */
export function buildChecklist({ business, itemsInUse }: Setup): ChecklistStep[] {
  return [
    {
      title: "Teach your bot",
      hint: ["collect", "done"].includes(business.setup_step)
        ? "Give us your website, photos or files, and we'll do the reading."
        : "You started this. Carry on where you stopped.",
      href: "/dashboard/setup",
      isDone: itemsInUse > 0,
    },
    {
      title: "Check your business details",
      hint: "What you do, when you're open, and a phone number or email.",
      href: "/dashboard/settings",
      isDone: Boolean(business.description && business.hours && (business.phone || business.email)),
    },
    {
      title: "Test your bot",
      hint: "Ask what your customers would ask.",
      href: "/dashboard/test",
      isDone: business.bot_tested_at !== null,
    },
    {
      title: "Add your Google review link",
      hint: "So finished jobs can bring you reviews. You can do this later.",
      href: "/dashboard/settings#google_review_url",
      isDone: business.google_review_url !== null,
    },
    {
      title: "Go live",
      hint: "Get your link, QR code and website chat.",
      href: "/dashboard/share",
      isDone: business.is_live,
    },
  ];
}

/** The one rule for going live: a bot with no information can answer nothing. */
export const canGoLive = (itemsInUse: number) => itemsInUse > 0;
