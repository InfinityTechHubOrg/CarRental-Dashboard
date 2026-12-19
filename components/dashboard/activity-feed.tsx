"use client";

import { memo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Activity } from "lucide-react";
import { useFleet } from "@/stores/fleet-store";
import { GlowCard } from "@/components/ui/glow-card";
import { EmptyState, LiveDot } from "@/components/ui/primitives";
import { EVENT_META } from "@/components/ui/event-meta";
import { fmtAgo, formatAED } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export const ActivityFeed = memo(function ActivityFeed() {
  const events = useFleet((s) => s.events);
  const now = useFleet((s) => Math.floor(s.now / 5000) * 5000);
  const list = events.slice(0, 14);

  return (
    <GlowCard className="flex h-full flex-col p-6">
      <div className="flex items-center justify-between">
        <p className="eyebrow">Live activity</p>
        <span className="flex items-center gap-2 text-[11px] text-teal">
          <LiveDot /> Streaming
        </span>
      </div>
      <div className="relative mt-4 max-h-[420px] flex-1 overflow-y-auto scrollbar-thin [mask-image:linear-gradient(to_bottom,black_85%,transparent)]" aria-live="polite" aria-relevant="additions">
        {list.length === 0 ? (
          <EmptyState icon={Activity} title="No activity yet" />
        ) : (
          <ol className="relative space-y-1 before:absolute before:inset-y-2 before:start-[13px] before:w-px before:bg-line/[0.07]">
            <AnimatePresence initial={false}>
              {list.map((e) => {
                const M = EVENT_META[e.kind];
                return (
                  <motion.li
                    key={e.id}
                    layout
                    initial={{ opacity: 0, x: -12, height: 0 }}
                    animate={{ opacity: 1, x: 0, height: "auto" }}
                    exit={{ opacity: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 34 }}
                    className="relative flex gap-3 py-2"
                  >
                    <span className={cn("relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ring-4 ring-background", M.tone)}>
                      <M.icon className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <p className="truncate text-[12.5px] font-medium">{e.title}</p>
                        <span className="ms-auto shrink-0 text-[10.5px] text-subtle">{fmtAgo(now - e.t)}</span>
                      </div>
                      <p className="truncate text-[11.5px] text-muted">{e.detail}</p>
                      {e.amount != null && (
                        <p className={cn("num font-mono text-[11px]", e.kind === "payment" ? "text-teal" : "text-amber")}>
                          {e.kind === "payment" ? "+" : ""}
                          {formatAED(e.amount)}
                        </p>
                      )}
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ol>
        )}
      </div>
    </GlowCard>
  );
});
