import { cn } from "@/lib/utils";

/** Inline Arabic text, isolated so it renders correctly inside LTR (and RTL) layouts. */
export function Ar({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <bdi lang="ar" dir="rtl" className={cn("text-muted/80", className)}>
      {children}
    </bdi>
  );
}
