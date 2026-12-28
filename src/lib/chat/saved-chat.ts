/**
 * Remembers which chat this is, so a refresh does not lose it. It uses
 * sessionStorage, which belongs to one tab and is gone when that closes: on a
 * shared phone, the next person must not find this conversation.
 */
const KEEP_FOR = 24 * 60 * 60_000; // Browsers can bring back a closed tab with its storage.
const keyFor = (slug: string) => `customer-bot:chat:${slug}`;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Some browsers block storage inside a website's widget. The chat then works as if it was new. */
function safely<T>(action: () => T): T | null {
  try {
    return action();
  } catch {
    return null;
  }
}

export function rememberChat(slug: string, token: string, now = Date.now(), store: () => Store = () => sessionStorage) {
  safely(() => store().setItem(keyFor(slug), JSON.stringify({ token, savedAt: now })));
}

export function recallChat(slug: string, now = Date.now(), store: () => Store = () => sessionStorage): string | null {
  return safely(() => {
    const { token, savedAt } = JSON.parse(store().getItem(keyFor(slug)) ?? "{}");
    return typeof token === "string" && now - savedAt < KEEP_FOR ? token : null;
  });
}

export function forgetChat(slug: string, store: () => Store = () => sessionStorage) {
  safely(() => store().removeItem(keyFor(slug)));
}

const MINUTE = 60_000;

/** How long until we look for the team's reply again. Null means stop: they also get it by email. */
export function nextCheck(waitedFor: number): number | null {
  if (waitedFor < 10 * MINUTE) return 15_000;
  return waitedFor < 120 * MINUTE ? MINUTE : null;
}
