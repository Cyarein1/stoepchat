import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Notice } from "@/components/notice";
import { SimplePage } from "@/components/simple-page";
import { Button } from "@/components/ui/button";
import { getOperator } from "@/lib/get-operator";
import { signInWithGoogle } from "./actions";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const errorMessages: Record<string, string> = {
  link: "That sign-in link has expired or was already used. Please ask for a new one.",
  google: "We couldn't sign you in with Google. Please try again, or use your email.",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <SimplePage title="Sign in" intro={<Intro />}>
      <Suspense>
        <SignInMessage searchParams={searchParams} />
      </Suspense>
      <LoginForm />
      {process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === "true" && (
        <form action={signInWithGoogle}>
          <Button type="submit" variant="outline" className="w-full">
            Continue with Google
          </Button>
        </form>
      )}
      <div className="flex flex-wrap gap-x-6">
        <Link href="/privacy" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">
          How we handle your information
        </Link>
        <Link href="/terms" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">Terms</Link>
      </div>
    </SimplePage>
  );
}

const Intro = () => (
  <>
    No password needed. Starting a new business is by invitation for now.{" "}
    <a href={`mailto:${getOperator().email}`} className="font-medium text-foreground underline underline-offset-4">Ask for one</a>
  </>
);

async function SignInMessage({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { error, deleted } = await searchParams;
  if (deleted) return <Notice>Your account is deleted. Thank you for trying us.</Notice>;
  const message = typeof error === "string" ? errorMessages[error] : undefined;
  return message ? <Notice tone="error">{message}</Notice> : null;
}
