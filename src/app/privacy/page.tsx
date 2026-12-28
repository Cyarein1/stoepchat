import type { Metadata } from "next";
import { List, Part } from "@/components/legal";
import { SimplePage } from "@/components/simple-page";
import { getOperator } from "@/lib/get-operator";

export const metadata: Metadata = { title: "Privacy" };

// Keep this true: when the app stores something new, sends it to a new company
// or keeps it for longer, change this page too.
const UPDATED = "27 December 2026";

const companies = [
  { name: "Supabase", job: "stores the information, in Ireland" },
  { name: "Vercel", job: "runs the app" },
  { name: "OpenAI", job: "reads messages and business information to write answers. It may keep them for a short time to check for misuse" },
  { name: "Resend", job: "sends our emails" },
  { name: "Meta", job: "carries WhatsApp messages, if you use WhatsApp" },
];

export default function PrivacyPage() {
  const { name, email } = getOperator();
  return (
    <SimplePage wide title="Privacy" intro={<p>Last updated {UPDATED}</p>}>
      <Part title="Who we are">
        <p>
          StoepChat is run by {name}. Businesses use it to answer their customers with an
          automated assistant, on their website and on WhatsApp.
        </p>
        <p>
          When you chat to a business, that business decides what happens to your information. We
          look after it for them.
        </p>
      </Part>

      <Part title="If you chat to a business">
        <List>
          <li>We save your messages and the replies, so the business can read them and help you.</li>
          <li>If you leave your name and email address, the business uses them to reply to you.</li>
          <li>
            On a website, your browser tab remembers which chat is yours for up to a day, so a refresh
            doesn&apos;t lose it. Closing the tab or starting a new chat ends that.
          </li>
          <li>
            On WhatsApp we also save your WhatsApp name, your phone number if WhatsApp shares it,
            and the id WhatsApp gives you.
          </li>
          <li>
            You only get an email asking for a review if you agreed to it. Every one of those emails
            has a link to stop them.
          </li>
          <li>To prevent misuse we count messages per visitor, using a code instead of your IP address.</li>
        </List>
        <p>Please don&apos;t send ID numbers, card numbers or health information in a chat.</p>
      </Part>

      <Part title="If you own a business">
        <p>
          We save your email address, your business details, the information you add for your
          assistant, and the customers and jobs you enter. We also save when you agreed to our terms, and your email
          address if you were invited. We use cookies only to keep you signed in.
        </p>
      </Part>

      <Part id="companies" title="Who else handles it">
        <p>We use these companies to run the app. They work outside South Africa.</p>
        <List>
          {companies.map(({ name, job }) => <li key={name}><strong>{name}</strong> {job}.</li>)}
        </List>
        <p>We don&apos;t sell your information or use it for advertising.</p>
      </Part>

      <Part title="How long we keep it">
        <p>
          Chats and contact details are kept until the business deletes them, or until you ask for
          them to be deleted.
        </p>
        <p>
          If you own a business, you can delete your account under Settings. That deletes your business,
          its chats, its customers and its files at once.
        </p>
      </Part>

      <Part id="delete" title="See, correct or delete your information">
        <p>
          Ask the business you chatted to, or email{" "}
          <a className="font-semibold text-primary underline underline-offset-4" href={`mailto:${email}`}>{email}</a>.
          Tell us which business it was and roughly when you chatted, so we can find the right chat.
          If you used WhatsApp, include your number.
        </p>
        <p>
          Not happy with how we handled it? You can complain to the Information Regulator of South
          Africa.
        </p>
      </Part>
    </SimplePage>
  );
}
