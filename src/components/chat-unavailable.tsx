import { SimplePage } from "@/components/simple-page";

/** Customers see this, so it carries no branding of ours. */
export default function ChatUnavailable() {
  return (
    <SimplePage showLogo={false} title="This chat isn't available"
      intro="Please check the link, or contact the business directly." />
  );
}
