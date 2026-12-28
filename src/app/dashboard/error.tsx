"use client";

import { Page } from "@/components/page";
import { Button } from "@/components/ui/button";

export default function DashboardError({ retry }: { retry: () => void }) {
  return (
    <Page title="Something went wrong" intro="Please try again in a moment.">
      <Button onClick={() => retry()}>Try again</Button>
    </Page>
  );
}
