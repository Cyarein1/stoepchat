/** When the current month began in South Africa, which is always UTC+2. */
export function startOfMonth(now = new Date()): Date {
  const local = new Date(now.getTime() + 2 * 3600_000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - 2 * 3600_000);
}
