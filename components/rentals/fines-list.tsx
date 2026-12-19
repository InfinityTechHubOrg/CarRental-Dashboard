"use client";

import { memo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, Gauge, ParkingCircle, ReceiptText, Fuel, Route, Smartphone, Sparkles } from "lucide-react";
import { useFleet, useRentalFines } from "@/stores/fleet-store";
import { overdueFine } from "@/lib/simulation/rental-math";
import { fmtDateTime, formatAED } from "@/lib/formatters";
import { EmptyState } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { Fine, FineStatus, FineType, Rental } from "@/types";

const TYPE_META: Record<FineType, { label: string; icon: React.ComponentType<{ className?: string }>; cls: string }> = {
  overdue: { label: "Overdue return penalty", icon: Clock, cls: "text-crimson bg-crimson/10" },
  salik: { label: "Salik toll", icon: Route, cls: "text-gold bg-gold/10" },
  speeding: { label: "RTA speeding fine", icon: Gauge, cls: "text-crimson bg-crimson/10" },
  parking: { label: "Parking fine", icon: ParkingCircle, cls: "text-amber bg-amber/10" },
  fuel: { label: "Fuel shortfall", icon: Fuel, cls: "text-amber bg-amber/10" },
  phone: { label: "Phone while driving", icon: Smartphone, cls: "text-crimson bg-crimson/10" },
  cleaning: { label: "Cleaning fee", icon: Sparkles, cls: "text-amber bg-amber/10" },
};

const STATUS: Record<FineStatus, { label: string; cls: string }> = {
  unpaid: { label: "Unpaid", cls: "text-crimson border-crimson/25 bg-crimson/10" },
  deposit: { label: "Charged to deposit", cls: "text-muted border-line/10 bg-line/[0.04]" },
  paid: { label: "Paid", cls: "text-teal border-teal/20 bg-teal/10" },
};

const FineRow = memo(function FineRow({ fine, highlight }: { fine: Fine; highlight: boolean }) {
  const M = TYPE_META[fine.type];
  return (
    <motion.li
      layout
      initial={{ opacity: 0, x: -14 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0 }}
      transition={{ type: "spring", stiffness: 360, damping: 32 }}
      className={cn("flex items-start gap-3 rounded-lg px-2.5 py-2", highlight && "animate-flash-row")}
    >
      <span className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md", M.cls)}>
        <M.icon className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <p className="truncate text-[12.5px] font-medium">{M.label}</p>
          {fine.live && fine.type === "overdue" && <span className="rounded bg-crimson/15 px-1 text-[9.5px] font-semibold uppercase tracking-wider text-crimson">Live</span>}
          <span className="num ms-auto shrink-0 font-mono text-[12.5px]">{formatAED(fine.amount)}</span>
        </div>
        <p className="truncate text-[11.5px] text-muted">{fine.description}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[10.5px] text-subtle">
          <span>{fmtDateTime(fine.timestamp)}</span>
          <span>·</span>
          <span>{fine.source}</span>
          {fine.blackPoints ? <span className="rounded bg-crimson/10 px-1 text-crimson">{fine.blackPoints} black points</span> : null}
          <span className={cn("ms-auto rounded border px-1.5 py-px text-[10px] font-medium", STATUS[fine.status].cls)}>{STATUS[fine.status].label}</span>
        </div>
      </div>
    </motion.li>
  );
});

export const FinesList = memo(function FinesList({ rental, compact }: { rental: Rental; compact?: boolean }) {
  const fines = useRentalFines(rental.id);
  const now = useFleet((s) => s.now);
  const lastFine = useFleet((s) => s.lastFine);
  const penalty = overdueFine(rental, now);
  const all = penalty && !rental.returnedAt ? [penalty, ...fines] : fines;
  const total = all.reduce((s, f) => s + f.amount, 0);
  const recent = lastFine && Date.now() - lastFine.at < 4000 ? lastFine.id : null;

  if (!all.length) return <EmptyState icon={ReceiptText} title="No fines or charges" body="Salik, RTA and parking fines appear here in real time." className="py-6" />;

  return (
    <div>
      <ul className={cn("space-y-0.5", compact && "max-h-[260px] overflow-y-auto scrollbar-thin")} aria-live="polite">
        <AnimatePresence initial={false}>
          {all.map((f) => (
            <FineRow key={f.id} fine={f} highlight={f.id === recent} />
          ))}
        </AnimatePresence>
      </ul>
      <div className="mt-2 flex items-center justify-between border-t border-line/[0.06] px-2.5 pt-2.5 text-[12px]">
        <span className="text-muted">{all.length} item{all.length > 1 ? "s" : ""}</span>
        <span className="num font-mono font-medium">{formatAED(total)}</span>
      </div>
    </div>
  );
});
