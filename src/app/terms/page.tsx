import type { Metadata } from "next";
import Link from "next/link";
import { legalLink, List, Part } from "@/components/legal";
import { SimplePage } from "@/components/simple-page";
import { getOperator } from "@/lib/get-operator";
import { TERMS_DATE } from "@/lib/terms";

export const metadata: Metadata = { title: "Terms" };

// These are also the written contract that POPIA (section 21) wants between a
// business and whoever handles personal information for it. When you change what
// they mean, change TERMS_VERSION too. Keep every promise here true.
export default function TermsPage() {
  const { name, email } = getOperator();
  return (
    <SimplePage wide title="Terms for businesses" intro={<p>From {TERMS_DATE}</p>}>
      <Part title="Who this is between">
        <p>
          You, the owner of a business, and {name}, who runs StoepChat. By ticking the box you agree to
          these terms for your business, and confirm that you may do that.
        </p>
      </Part>

      <Part title="What you get">
        <p>
          An automated assistant that answers your customers from the information you approved, and passes
          other questions to you. It is a try-out and it is free. Before anything costs money, we will ask
          you first.
        </p>
      </Part>

      <Part title="What you take care of">
        <List>
          <li>Check your information and keep it up to date. The assistant repeats what you approved.</li>
          <li>Only add documents, photos and websites that you are allowed to use.</li>
          <li>Reply to the questions that are passed to you.</li>
          <li>Only add a customer for review emails if that customer agreed to it.</li>
          <li>Don&apos;t collect ID numbers, card numbers or health information with the chat.</li>
          <li>Don&apos;t use it to mislead people, to send spam or for anything illegal.</li>
          <li>Keep your email account safe. Whoever can open your email can sign in.</li>
        </List>
      </Part>

      <Part title="What the assistant can get wrong">
        <p>
          Answers are written by AI. They are checked against your information, but mistakes can still
          happen, and the app can be unavailable at times. Don&apos;t rely on it for emergencies, or for
          medical, legal or financial advice. You decide what you promise your customers.
        </p>
      </Part>

      <Part id="information" title="Your customers' information">
        <p>
          Under South Africa&apos;s privacy law (POPIA), your business is responsible for your customers&apos;
          information. We handle it for you, and we agree to this:
        </p>
        <List>
          <li>We only use it to run this service for you, and keep it confidential.</li>
          <li>
            We keep it safe, as section 19 of POPIA asks: connections are encrypted, each owner can only
            see their own business, and we improve this when we find new risks.
          </li>
          <li>
            If we have reason to believe that somebody saw or took it without permission, we tell you
            immediately, with what we know. You then tell your customers and the Information Regulator,
            and we help you.
          </li>
          <li>
            We use the companies on our <Link href="/privacy#companies" className={legalLink}>privacy page</Link> to
            store and process it, outside South Africa. You agree to that.
          </li>
          <li>We help you when a customer asks to see, correct or delete their information.</li>
          <li>When you delete your account, we delete it.</li>
        </List>
      </Part>

      <Part title="Stopping">
        <p>
          You can stop at any time by deleting your account under Settings. We can stop the service or an
          account too. We will email you first and give you time to copy what you need, unless an account is
          used to harm others.
        </p>
      </Part>

      <Part title="The law and changes">
        <p>
          South African law applies. Nothing here takes away rights that the law gives you. If these terms
          change in a way that matters, we ask you to agree again before you go on.
        </p>
        <p>
          Questions? Email <a className={legalLink} href={`mailto:${email}`}>{email}</a>.
        </p>
      </Part>
    </SimplePage>
  );
}
