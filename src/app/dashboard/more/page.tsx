import { ChevronRight, FlaskConical, Settings, Share2, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { signOut } from "@/app/login/actions";
import { cardList, Page } from "@/components/page";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "More" };

const links = [
  { href: "/dashboard/jobs", icon: Star, title: "Reviews", hint: "Finished jobs and review requests" },
  { href: "/dashboard/share", icon: Share2, title: "Share your bot", hint: "Link, QR code and website chat" },
  { href: "/dashboard/test", icon: FlaskConical, title: "Test your bot", hint: "Ask what a customer would ask" },
  { href: "/dashboard/settings", icon: Settings, title: "Settings", hint: "Business details, emails and greeting" },
];

/** The menu items that don't fit along the bottom of a phone. */
export default function MorePage() {
  return (
    <Page title="More">
      <ul className={cardList}>
        {links.map(({ href, icon: Icon, title, hint }) => (
          <li key={href}>
            <Link href={href} className="flex min-h-16 items-center gap-4 px-4 py-3 hover:bg-muted">
              <Icon aria-hidden className="size-5 shrink-0 text-primary" />
              <span className="flex-1">
                <span className="block font-semibold">{title}</span>
                <span className="block text-sm text-muted-foreground">{hint}</span>
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
      <form action={signOut}>
        <Button type="submit" variant="outline">Sign out</Button>
      </form>
    </Page>
  );
}
