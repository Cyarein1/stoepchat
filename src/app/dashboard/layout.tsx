import { Suspense } from "react";
import { signOut } from "@/app/login/actions";
import { DashboardNav } from "@/components/dashboard-nav";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    // The space at the bottom keeps the phone menu from covering the last button.
    <div className="flex flex-1 flex-col bg-canvas pb-24 md:flex-row md:pb-0">
      <header className="flex items-center border-b bg-card px-4 py-3 md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:flex-col md:items-stretch md:gap-8 md:border-r md:border-b-0 md:px-4 md:py-6">
        <Logo className="md:px-3" />
        {/* The menu highlights the current page, which on pages like /questions/[id]
            is only known per request. */}
        <Suspense>
          <DashboardNav />
        </Suspense>
        {/* On phones this is under "More". */}
        <form action={signOut} className="mt-auto hidden md:block">
          <Button type="submit" variant="ghost" className="w-full justify-start px-4 text-muted-foreground">
            Sign out
          </Button>
        </form>
      </header>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
