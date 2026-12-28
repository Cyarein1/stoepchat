import type { WeekHours } from "@/lib/setup/hours";
import type { TablesInsert } from "@/lib/supabase/database.types";

/** A made-up workshop. Used for the public demo and by `npm run eval`. */
export const demoBusiness = {
  name: "Blue Crane Auto Care",
  slug: "blue-crane-auto-care",
  description: "Car servicing and repairs in Centurion.",
  hours: "Monday to Friday 07:00 to 17:30, Saturday 08:00 to 13:00",
  bot_greeting: "Hi! Ask me about services, prices or bookings at Blue Crane Auto Care.",
  is_live: true,
  setup_step: "collect",
} satisfies Partial<TablesInsert<"businesses">>;

const weekday = { opens: "07:00", closes: "17:30" };
/** The normal week, as the owner would fill it in. The calendar starts from this. */
export const demoWeek: WeekHours = {
  Monday: weekday, Tuesday: weekday, Wednesday: weekday, Thursday: weekday, Friday: weekday,
  Saturday: { opens: "08:00", closes: "13:00" }, Sunday: null, "Public holidays": null,
};

/** Questions the owner answered in their own words. */
export const demoAnswers = [
  {
    question: "When are you open?",
    answer:
      "Monday to Friday, 07:00 to 17:30. Saturday, 08:00 to 13:00, for collections, punctures and batteries only. We are closed on Sundays and public holidays.",
  },
  {
    question: "Where are you, and how can customers contact you?",
    answer:
      "Unit 4, 118 Jakaranda Road, Hennops Park, Centurion. Phone 012 555 0142. There is free parking in front of the workshop.",
  },
  {
    question: "What services do you offer?",
    answer:
      "Minor and major services, brakes, batteries, wheel alignment and balancing, puncture repairs, diagnostics, air conditioning, clutches and gearboxes, inspections of used cars, and towing. We do not do panel beating, spray painting, windscreens or roadworthy certificates.",
  },
  {
    question: "How do customers make a booking?",
    answer:
      "Phone us on 012 555 0142 during working hours. Tell us the make, model, year and mileage of your car. We confirm by SMS.",
  },
];

/** Uploaded files. The draft is left unapproved, so the bot must never use it. */
export const demoDocuments = [
  { file: "price-list.pdf", approved: true },
  { file: "workshop-policies.docx", approved: true },
  { file: "winter-check.txt", approved: true },
  { file: "price-list-next-year-draft.pdf", approved: false },
];
