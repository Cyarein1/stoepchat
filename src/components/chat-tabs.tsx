import Link from "next/link";

const tabs = [
  { id: "waiting", href: "/dashboard/questions", label: "Waiting for you" },
  { id: "all", href: "/dashboard/conversations", label: "All chats" },
] as const;

/** Switches between the owner's queue and every chat. */
export function ChatTabs({ current }: { current: (typeof tabs)[number]["id"] }) {
  return (
    <nav aria-label="Chats" className="flex gap-2">
      {tabs.map(({ id, href, label }) => (
        <Link key={id} href={href} aria-current={id === current ? "page" : undefined}
          className="inline-flex min-h-11 items-center rounded-full border bg-card px-4 font-semibold text-muted-foreground hover:text-foreground aria-[current]:border-foreground aria-[current]:bg-foreground aria-[current]:text-white">
          {label}
        </Link>
      ))}
    </nav>
  );
}
