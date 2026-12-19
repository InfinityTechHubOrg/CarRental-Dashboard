"use client";

import { memo, useEffect, useRef } from "react";
import { useFleet, useRentalFines } from "@/stores/fleet-store";
import { fmtDuration, formatAED } from "@/lib/formatters";
import { rentalFinance, rentalStatus } from "@/lib/simulation/rental-math";
import { RentalStatusBadge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { Rental } from "@/types";

/** Briefly flashes its content when `value` changes (never on mount). */
export function Flash({ value, children, className }: { value: unknown; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  useEffect(() => {
    if (prev.current === value) return;
    prev.current = value;
    const el = ref.current;
    if (!el) return;
    el.classList.remove("animate-flash-cell");
    void el.offsetWidth;
    el.classList.add("animate-flash-cell");
  }, [value]);
  return (
    <span ref={ref} className={cn("inline-block rounded", className)}>
      {children}
    </span>
  );
}

export const LiveOverdue = memo(function LiveOverdue({ rental }: { rental: Rental }) {
  const now = useFleet((s) => s.now);
  if (rental.returnedAt) {
    const late = rental.returnedAt - rental.dueAt;
    return late > 0 ? <span className="num font-mono text-[11.5px] text-muted">Late {fmtDuration(late)}</span> : <span className="text-[12px] text-subtle">On time</span>;
  }
  const diff = now - rental.dueAt;
  if (diff > 0)
    return (
      <span className="num inline-flex items-center gap-1.5 font-mono text-[11.5px] font-medium text-crimson">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-crimson" />
        {fmtDuration(diff, true)}
      </span>
    );
  if (-diff <= 2 * 3600_000) return <span className="num font-mono text-[11.5px] text-amber">in {fmtDuration(-diff)}</span>;
  return <span className="text-[12px] text-subtle">—</span>;
});

export const LiveStatus = memo(function LiveStatus({ rental }: { rental: Rental }) {
  const status = useFleet((s) => rentalStatus(rental, s.now));
  return <RentalStatusBadge status={status} />;
});

export const LiveFines = memo(function LiveFines({ rental }: { rental: Rental }) {
  const fines = useRentalFines(rental.id);
  const now = useFleet((s) => s.now);
  const f = rentalFinance(rental, fines, now);
  if (!f.fineCount) return <span className="text-[12px] text-subtle">None</span>;
  const hasUnpaid = f.finesUnpaid > 0;
  return (
    <Flash value={f.fineCount}>
      <span className="inline-flex items-center gap-2">
        <span className={cn("num flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[10.5px] font-semibold", hasUnpaid ? "bg-crimson text-white" : "bg-line/[0.08] text-muted")}>
          {f.fineCount}
        </span>
        <span className="num font-mono text-[12px]">{formatAED(f.finesTotal, false)}</span>
      </span>
    </Flash>
  );
});

export const LiveBalance = memo(function LiveBalance({ rental }: { rental: Rental }) {
  const fines = useRentalFines(rental.id);
  const now = useFleet((s) => s.now);
  const { balance } = rentalFinance(rental, fines, now);
  const rounded = Math.round(balance);
  return (
    <Flash value={rounded} className={cn("num font-mono text-[12px]", balance > 0.5 ? "text-foreground" : "text-subtle")}>
      {balance > 0.5 ? formatAED(balance) : "Settled"}
    </Flash>
  );
});
