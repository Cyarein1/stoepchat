import type { ReactNode } from "react";

/** A titled part of the privacy page or the terms. */
export function Part({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="space-y-2 text-pretty">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export const List = ({ children }: { children: ReactNode }) => (
  <ul className="list-disc space-y-1.5 pl-5">{children}</ul>
);

export const legalLink = "font-semibold text-primary underline underline-offset-4";
