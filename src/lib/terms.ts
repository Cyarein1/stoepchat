/**
 * Change this whenever the meaning of the terms changes. Every owner is then
 * asked to agree again before they can use their dashboard.
 */
export const TERMS_VERSION = "2026-12-27";
export const TERMS_DATE = "27 December 2026";

export const hasAgreed = (business: { terms_version: string | null }) => business.terms_version === TERMS_VERSION;
