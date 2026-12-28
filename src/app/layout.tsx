import type { Metadata } from "next";
import { Figtree, Gabarito } from "next/font/google";
import "./globals.css";

// Served from our own address, so visitors' browsers never contact Google.
const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
const gabarito = Gabarito({ variable: "--font-gabarito", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "StoepChat: answer your customers, even when you're busy",
  description:
    "An assistant that answers your customers using only the information you approve.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-ZA" className={`${figtree.variable} ${gabarito.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
