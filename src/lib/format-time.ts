/** The server runs in another time zone, so the time zone is set here. */
export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
    timeZone: "Africa/Johannesburg",
  }).format(new Date(iso));
}
