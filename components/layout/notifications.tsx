"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, BellOff } from "lucide-react";
import { useFleet } from "@/stores/fleet-store";
import { fmtAgo, formatAED } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { EVENT_META } from "@/components/ui/event-meta";
import { EmptyState } from "@/components/ui/primitives";

const ALERT_KINDS = new Set(["fine", "alert", "immobilise"]);

export function Notifications() {
  const events = useFleet((s) => s.events);
  const now = useFleet((s) => s.now);
  const anchor = useFleet((s) => s.anchor);
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const since = seenAt ?? anchor - 6 * 3600_000;
  const alerts = useMemo(() => events.filter((e) => ALERT_KINDS.has(e.kind)), [events]);
  const unread = alerts.filter((e) => e.t > since).length;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => {
          setOpen((o) => !o);
          setSeenAt(now);
        }}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-line/[0.05] hover:text-foreground"
        aria-label={`Notifications, ${unread} unread`}
        aria-expanded={open}
      >
        <Bell className="h-[17px] w-[17px]" strokeWidth={1.75} />
        <AnimatePresence>
          {unread > 0 && (
            <motion.span
              key={unread}
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.4, opacity: 0 }}
              className="num absolute -end-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-crimson px-1 font-mono text-[9.5px] font-semibold text-white ring-2 ring-background"
            >
              {unread > 9 ? "9+" : unread}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="glass absolute end-0 top-11 z-50 w-[340px] origin-top-right rounded-xl !bg-surface/95 p-2"
            role="dialog"
            aria-label="Notifications"
          >
            <div className="flex items-center justify-between px-2 pb-2 pt-1">
              <p className="font-display text-[13px] font-semibold">Alerts & fines</p>
              <span className="text-[11px] text-muted">{alerts.length} recent</span>
            </div>
            <div className="max-h-[360px] overflow-y-auto scrollbar-thin" aria-live="polite">
              {alerts.length === 0 ? (
                <EmptyState icon={BellOff} title="All quiet" body="New fines and telematics alerts will appear here." />
              ) : (
                alerts.slice(0, 14).map((e) => {
                  const M = EVENT_META[e.kind];
                  return (
                    <div key={e.id} className="flex gap-3 rounded-lg px-2 py-2.5 hover:bg-line/[0.03]">
                      <span className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md", M.tone)}>
                        <M.icon className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate text-[12.5px] font-medium">{e.title}</p>
                          <span className="shrink-0 text-[10.5px] text-subtle">{fmtAgo(now - e.t)}</span>
                        </div>
                        <p className="truncate text-[11.5px] text-muted">{e.detail}</p>
                        {e.amount != null && <p className="num mt-0.5 font-mono text-[11px] text-amber">{formatAED(e.amount)}</p>}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
