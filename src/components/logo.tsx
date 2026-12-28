import { cn } from "@/lib/utils";

/** The name beside a chat bubble with the sun in it. Same shape as app/icon.svg. */
export function Logo({ onBlue = false, className }: { onBlue?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-heading text-lg font-bold", className)}>
      <svg aria-hidden viewBox="0 0 32 32" className="size-7">
        <path
          d="M10 3h12a7 7 0 0 1 7 7v8a7 7 0 0 1-7 7h-7l-7.4 4.6A1 1 0 0 1 6 28.7V24a7 7 0 0 1-3-6v-8a7 7 0 0 1 7-7z"
          className={onBlue ? "fill-white" : "fill-primary"}
        />
        <circle cx="16" cy="14" r="5" className="fill-sun" />
      </svg>
      StoepChat
    </span>
  );
}
