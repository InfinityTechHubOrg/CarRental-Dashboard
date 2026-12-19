import { cn } from "@/lib/utils";

/** Abstract falcon-wing monogram. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("h-8 w-8", className)} aria-hidden>
      <defs>
        <linearGradient id="ff-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="rgb(var(--gold))" />
          <stop offset="1" stopColor="rgb(var(--gold))" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <rect x="0.5" y="0.5" width="31" height="31" rx="9" fill="rgb(var(--surface-2))" stroke="rgb(var(--line) / 0.1)" />
      <path d="M7 21.5C11 14 16.5 9.5 25 8c-3.2 2.4-5.4 5-6.6 8.2 2.3-.9 4.4-1.1 6.6-.7-4.4 1.6-8.8 3.8-12.6 6.9L7 21.5z" fill="url(#ff-g)" />
      <path d="M7 21.5l5.4.9" stroke="rgb(var(--foreground) / 0.35)" strokeWidth="0.8" strokeLinecap="round" />
    </svg>
  );
}
