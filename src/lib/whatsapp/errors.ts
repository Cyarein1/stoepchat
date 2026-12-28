/** Meta did not take a message. The code is Meta's, when it gave one. */
export class WhatsAppError extends Error {
  override name = "WhatsAppError";
  readonly code: number | undefined;
  constructor(code: number | undefined, message = `WhatsApp did not take the message: ${code}`) {
    super(message);
    this.code = code;
  }
}

/** Meta will not deliver this message, so sending it again is pointless. */
export class WhatsAppRefusedError extends WhatsAppError {
  override name = "WhatsAppRefusedError";
  constructor(code: number | undefined) {
    super(code, `WhatsApp refused the message: ${code}`);
  }
}

/** Meta's code for "more than 24 hours since the customer wrote". */
export const WINDOW_CLOSED = 131047;
/** 131026: cannot receive it. 131030: not on a test number's list. 131062: no reply to this id. */
const FINAL = [WINDOW_CLOSED, 131026, 131030, 131062];
/** Too fast for the number (130429) or for this customer (131056). */
const TOO_FAST = [130429, 131056];
/**
 * The access token stopped working or lost its access (0, 3, 10, 190, 131005),
 * the account is blocked (368, 131031), or Meta wants a payment (131042).
 */
const ACCOUNT = [0, 3, 10, 190, 368, 131005, 131031, 131042];

export const isFinal = (code: number | undefined) => code !== undefined && FINAL.includes(code);
export const isTemporary = (status: number, code: number | undefined) =>
  status >= 500 || (code !== undefined && TOO_FAST.includes(code));

/** Who is affected: every customer, only this one, or can't we tell? */
export type Problem = "account" | "customer" | "unclear";

export function problemBehind(code: number | null | undefined): Problem {
  if (code === null || code === undefined) return "unclear";
  if (ACCOUNT.includes(code) || (code >= 200 && code <= 299)) return "account";
  return isFinal(code) || code === 131056 ? "customer" : "unclear";
}
