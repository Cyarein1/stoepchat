import { LinkButton } from "@/components/link-button";
import { SimplePage } from "@/components/simple-page";

export default function NotFound() {
  return (
    <SimplePage title="We couldn't find that page" intro="It may have been moved or deleted.">
      <LinkButton href="/">Go to the start</LinkButton>
    </SimplePage>
  );
}
