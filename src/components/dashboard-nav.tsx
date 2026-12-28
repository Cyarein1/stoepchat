"use client";

import { BookOpen, CalendarDays, House, Menu, MessageCircle, Settings, Share2, Star, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type Item = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Other addresses that belong to this menu item. */
  also?: string[];
  only?: "phone" | "desktop";
};

const items: Item[] = [
  { href: "/dashboard", label: "Home", icon: House },
  { href: "/dashboard/questions", label: "Chats", icon: MessageCircle, also: ["/dashboard/conversations"] },
  { href: "/dashboard/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/dashboard/knowledge", label: "My info", icon: BookOpen, also: ["/dashboard/test"] },
  { href: "/dashboard/jobs", label: "Reviews", icon: Star, only: "desktop" },
  // A phone has room for five. The rest are behind "More".
  { href: "/dashboard/more", label: "More", icon: Menu, only: "phone", also: ["/dashboard/jobs", "/dashboard/share", "/dashboard/settings"] },
  { href: "/dashboard/share", label: "Share", icon: Share2, only: "desktop" },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, only: "desktop" },
];

/** Along the bottom on phones, within reach of a thumb. Down the side on larger screens. */
export function DashboardNav() {
  const pathname = usePathname();
  const isIn = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 flex border-t bg-card px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:static md:flex-col md:gap-1 md:border-0 md:bg-transparent md:p-0"
    >
      {items.map(({ href, label, icon: Icon, also = [], only }) => {
        const isActive = href === "/dashboard" ? pathname === href : [href, ...also].some(isIn);
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              "md:min-h-12 md:flex-none md:flex-row md:justify-start md:gap-3 md:px-4 md:text-base",
              isActive ? "bg-secondary text-primary" : "text-muted-foreground hover:text-foreground",
              only === "phone" && "md:hidden",
              only === "desktop" && "hidden md:flex",
            )}
          >
            <Icon aria-hidden className="size-6 md:size-5" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
