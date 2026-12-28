import type { DayStatus } from "./day-status";

/** One day in a few words, for the owner. */
export function shortStatus({ status, hours, holiday }: Pick<DayStatus, "status" | "hours" | "holiday">): string {
  if (status === "closed") return "Closed";
  if (status === "full") return "Fully booked";
  if (status === "open") return `Open ${hours?.opens} to ${hours?.closes}`;
  return holiday ? "Are you open?" : "Normal hours";
}
