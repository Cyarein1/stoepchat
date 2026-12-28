type Props = { business: { name: string; phone: string | null; email: string | null } };

/** Shown under every customer chat. Short first, with the details one tap away. */
export function PrivacyNotice({ business }: Props) {
  const contact = [business.phone, business.email].filter(Boolean).join(" or ");
  return (
    <div className="space-y-1 text-sm text-pretty text-muted-foreground">
      <p>
        You&apos;re chatting to an automated assistant. Please don&apos;t share private information like
        ID or card numbers.
      </p>
      <details>
        <summary className="cursor-pointer py-1 underline underline-offset-4">
          How your information is used
        </summary>
        <ul className="list-disc space-y-1 py-1 pl-5">
          <li>
            Your chat is saved so that {business.name} can read it and help you. It is stored on
            servers outside South Africa.
          </li>
          <li>
            Your messages are sent to OpenAI, which writes the answers. This can happen outside South
            Africa.
          </li>
          <li>
            This browser tab remembers the chat for up to a day, so a refresh doesn&apos;t lose it. On a shared
            phone or computer, close the tab or tap &quot;Start a new chat&quot; when you&apos;re done.
          </li>
          <li>If you leave your name and email, they are used to reply to your question.</li>
          <li>
            To see, correct or delete your information, contact {business.name}
            {contact && ` on ${contact}`}.
          </li>
          <li>
            {/* A new tab, so the chat stays open. */}
            <a href="/privacy" target="_blank" className="underline underline-offset-4">Read more about privacy</a>
          </li>
        </ul>
      </details>
    </div>
  );
}
