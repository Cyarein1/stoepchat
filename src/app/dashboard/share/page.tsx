import type { Metadata } from "next";
import Image from "next/image";
import QRCode from "qrcode";
import { LinkButton } from "@/components/link-button";
import { card, Page, Section } from "@/components/page";
import { buttonVariants } from "@/components/ui/button";
import { requireBusiness } from "@/lib/auth/session";
import { countItemsInUse } from "@/lib/knowledge/count";
import { canGoLive } from "@/lib/onboarding/checklist";
import { chatLink, embedCode, whatsAppLink } from "@/lib/share-links";
import { cn } from "@/lib/utils";
import { CopyField } from "./copy-field";
import { LiveButton } from "./live-button";
import { findWhatsAppNumber } from "./whatsapp-number";

export const metadata: Metadata = { title: "Share your bot" };

export default async function SharePage() {
  const { db, business } = await requireBusiness();
  return business.is_live ? (
    <ShareTools slug={business.slug} whatsApp={await findWhatsAppNumber(db, business.id)} />
  ) : (
    <GoLive slug={business.slug} isReady={canGoLive(await countItemsInUse(db, business.id))} />
  );
}

function GoLive({ slug, isReady }: { slug: string; isReady: boolean }) {
  return (
    <Page title="Go live">
      {isReady ? (
        <>
          <p className="text-pretty text-muted-foreground">
            Customers will be able to chat to your bot. You&apos;ll get a link, a QR code to print, and
            a line of code for your website. You can take it offline at any time.
          </p>
          <div className="flex flex-wrap gap-2">
            <LiveButton isLive={false} />
            <LinkButton href={`/chat/${slug}`} variant="outline">See what customers see</LinkButton>
          </div>
        </>
      ) : (
        <>
          <p className="text-pretty text-muted-foreground">
            Your bot has nothing to answer from yet. Add your prices or opening hours first.
          </p>
          <LinkButton href="/dashboard/knowledge">Add your information</LinkButton>
        </>
      )}
    </Page>
  );
}

async function ShareTools({ slug, whatsApp }: { slug: string; whatsApp: string | null }) {
  const link = chatLink(slug);
  const qrCode = await QRCode.toDataURL(link, { width: 480, margin: 2 });

  return (
    <Page title="Share your bot" intro="Your bot is live. Use any of these.">
      {whatsApp && (
        <Section id="whatsapp" title="Your bot on WhatsApp">
          <p className="text-pretty text-muted-foreground">
            Your bot answers customers who write to {whatsApp}. This link opens that chat.
          </p>
          <CopyField label="your WhatsApp link" text={whatsAppLink(whatsApp)} />
        </Section>
      )}

      <Section id="link" title="Your link">
        <p className="text-pretty text-muted-foreground">
          Put it in your WhatsApp profile, Facebook page or email signature.
        </p>
        <CopyField label="your link" text={link} />
        <LinkButton href={`/chat/${slug}`} variant="ghost" className="-ml-5">Open your chat</LinkButton>
      </Section>

      <Section id="qr" title="Your QR code">
        <p className="text-pretty text-muted-foreground">
          Print it for your counter, window or van. Customers scan it to start chatting.
        </p>
        <Image src={qrCode} alt={`QR code that opens ${link}`} width={200} height={200} unoptimized
          className={card} />
        {/* A normal link, not next/link: this downloads a file. */}
        <a href="/dashboard/share/qr" download className={cn(buttonVariants({ variant: "outline" }))}>
          Download QR code
        </a>
      </Section>

      <Section id="website" title="Chat on your website">
        <p className="text-pretty text-muted-foreground">
          Paste this line into your website, just before <code>&lt;/body&gt;</code>. If someone else
          looks after your website, send it to them.
        </p>
        <CopyField label="the website code" text={embedCode(slug)} />
      </Section>

      <Section id="offline" title="Take a break">
        <p className="text-pretty text-muted-foreground">
          Customers will see that the chat isn&apos;t available. Your link and QR code work again when
          you go back live.
        </p>
        <LiveButton isLive />
      </Section>
    </Page>
  );
}
