const HOUR = 60 * 60 * 1000;

/** Meta's rule: after this we may not write until the customer writes again. */
const WINDOW = 24 * HOUR;
/** An hour early, because telling the customer must happen inside the window. */
export const WHATSAPP_EXPIRES_AFTER = 23 * HOUR;

export const windowCloses = (lastMessageAt: string) => new Date(Date.parse(lastMessageAt) + WINDOW);
export const isWindowOpen = (lastMessageAt: string, now = Date.now()) => now < windowCloses(lastMessageAt).getTime();
