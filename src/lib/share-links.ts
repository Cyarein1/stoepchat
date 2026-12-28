import "server-only";
import { getAppEnv } from "@/lib/env/server";

export const chatLink = (slug: string) => new URL(`/chat/${slug}`, getAppEnv().APP_URL).toString();

/** The one line owners paste into their website. Slugs are only a-z, 0-9 and dashes. */
export const embedCode = (slug: string) =>
  `<script src="${new URL("/widget.js", getAppEnv().APP_URL)}" data-business="${slug}" async></script>`;

/** WhatsApp's own link format: only digits, with the country code. */
export const whatsAppLink = (displayNumber: string) => `https://wa.me/${displayNumber.replace(/\D/g, "")}`;
