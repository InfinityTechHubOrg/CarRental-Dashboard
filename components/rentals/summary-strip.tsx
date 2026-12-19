"use client";

import { memo } from "react";
import { motion } from "framer-motion";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { formatNumber } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { useRentalSummary } from "./use-rental-rows";

type Summary = ReturnType<typeof useRentalSummary>;

export const SummaryStrip = memo(function SummaryStrip({ s }: { s: Summary }) {
  const items = [
    { label: "Active rentals", value: s.active, sub: `${s.dueSoon} due within 2h`, aed: false, tone: "" },
    { label: "Outstanding fines", value: s.outstanding, sub: "Unpaid incl. live penalties", aed: true, tone: "text-amber" },
    { label: "Overdue", value: s.overdueCount, sub: `AED ${formatNumber(s.overdueValue)} accruing`, aed: false, tone: s.overdueCount ? "text-crimson" : "" },
    { label: "Collected today", value: s.collectedToday, sub: "Payments, fines & extras", aed: true, tone: "text-gold" },
  ];
  return (
    <div className="glass grid grid-cols-2 overflow-hidden rounded-2xl lg:grid-cols-4">
      {items.map((it, i) => (
        <motion.div
          key={it.label}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.05 }}
          className={cn("relative px-5 py-4 md:px-6 md:py-5", i > 0 && "border-s border-line/[0.06]", i === 2 && "max-lg:border-s-0 max-lg:border-t", i === 3 && "max-lg:border-t")}
        >
          <p className="eyebrow">{it.label}</p>
          <p className={cn("mt-2 font-display text-[26px] font-semibold leading-none tracking-tight md:text-[30px]", it.tone)}>
            {it.aed && <span className="me-1.5 text-[13px] font-medium text-muted">AED</span>}
            <AnimatedNumber value={it.value} />
          </p>
          <p className="mt-1.5 text-[11.5px] text-muted">{it.sub}</p>
        </motion.div>
      ))}
    </div>
  );
});
