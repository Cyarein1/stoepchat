import Link from "next/link";
import { ChatBubble } from "@/components/chat-bubble";
import { LinkButton } from "@/components/link-button";
import { Logo } from "@/components/logo";

const steps = [
  { title: "Tell it about your business", text: "Answer a few questions or upload a price list. Nothing is used until you approve it." },
  { title: "Test it yourself", text: "Ask what your customers ask, and fix any answer you don't like." },
  { title: "Share it", text: "Send a link, print a QR code, or add the chat to your website." },
];

const promises = [
  { title: "It doesn't guess", text: "Your bot only uses information you approved, and shows customers where each answer came from." },
  { title: "Money questions come to you", text: "Refunds, discounts, complaints and booking changes are passed to you, often with a draft reply to approve or edit." },
  { title: "It helps you get reviews", text: "Finish a job and your customer gets a polite email asking for a Google review, if they agreed to it." },
];

export default function Home() {
  return (
    <main className="flex-1">
      <div className="bg-primary text-primary-foreground">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <div className="flex items-center justify-between py-4">
            <Logo onBlue />
            <Link href="/login" className="inline-flex min-h-11 items-center rounded-xl px-3 font-semibold outline-none hover:underline focus-visible:ring-3 focus-visible:ring-white/70">
              Sign in
            </Link>
          </div>
          <div className="grid items-center gap-10 pt-8 pb-14 md:grid-cols-[1.1fr_1fr] md:gap-14 md:pt-12 md:pb-20">
            <header className="space-y-6">
              <h1 className="text-5xl leading-[1.02] font-extrabold text-balance sm:text-6xl lg:text-7xl">
                Answer your customers, even when you&apos;re busy
              </h1>
              <p className="max-w-md text-lg text-pretty">
                A friendly assistant for small South African businesses. Set it up from your phone in
                about 10 minutes. By invitation for now.
              </p>
              <LinkButton href="/login" variant="sun" className="h-14 px-7 text-lg">Get started</LinkButton>
            </header>
            <ExampleChat />
          </div>
        </div>
      </div>

      <section aria-labelledby="how" className="mx-auto w-full max-w-6xl space-y-8 px-5 py-14 sm:px-8 md:py-20">
        <h2 id="how" className="text-4xl font-bold text-balance">Ready in three steps</h2>
        <ol className="grid gap-8 md:grid-cols-3 md:gap-10">
          {steps.map(({ title, text }, index) => (
            <li key={title} className="flex gap-4 md:block md:space-y-3">
              <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-sun font-heading text-xl font-bold">
                {index + 1}
              </span>
              <div className="space-y-1">
                <h3 className="text-xl font-semibold">{title}</h3>
                <p className="text-pretty text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="control" className="bg-canvas">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-14 sm:px-8 md:grid-cols-[1fr_1.4fr] md:gap-14 md:py-20">
          <h2 id="control" className="text-4xl font-bold text-balance">You stay in charge of what it says</h2>
          <ul className="divide-y border-y">
            {promises.map(({ title, text }) => (
              <li key={title} className="space-y-1 py-5">
                <h3 className="text-xl font-semibold">{title}</h3>
                <p className="max-w-prose text-pretty text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="bg-sun">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-12 sm:px-8">
          <p className="font-heading text-3xl font-bold text-balance">Give your phone a rest.</p>
          <LinkButton href="/login" className="h-14 bg-foreground px-7 text-lg hover:bg-foreground/85">Get started</LinkButton>
        </div>
      </div>

      <footer className="mx-auto flex gap-6 w-full max-w-6xl px-5 py-4 sm:px-8">
        <Link href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-4">Privacy</Link>
        <Link href="/terms" className="inline-flex min-h-11 items-center underline underline-offset-4">Terms</Link>
      </footer>
    </main>
  );
}

/** Shows the product at work, using the same chat bubbles as the real chat. */
function ExampleChat() {
  return (
    <figure className="mx-auto w-full max-w-md text-foreground">
      <div className="overflow-hidden rounded-[2rem] bg-card shadow-[0_24px_60px_-20px_rgb(10_20_70/0.6)]">
        <p className="border-b px-5 py-4 font-heading text-lg font-bold">Thandi&apos;s Hair Studio</p>
        <div className="space-y-4 p-5">
          <ChatBubble from="You">How much are box braids?</ChatBubble>
          <div className="space-y-1">
            <ChatBubble>Box braids start at R650 and take about 4 hours.</ChatBubble>
            <p className="text-sm text-muted-foreground">Source: Price list</p>
          </div>
          <ChatBubble from="You">Can I get a refund on my deposit?</ChatBubble>
          <ChatBubble>Let me check with the team and get back to you.</ChatBubble>
        </div>
        <div className="space-y-1 bg-sun px-5 py-4">
          <p className="font-heading text-lg font-bold">Thandi gets the refund question</p>
          <p>One tap to reply when there&apos;s time. The customer gets it by email.</p>
        </div>
      </div>
      <figcaption className="pt-4 text-center text-sm text-primary-foreground">Example chat with a made-up business</figcaption>
    </figure>
  );
}
