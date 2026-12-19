"use client";

import { memo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FileClock, Lock, MessageSquare, Undo2, Unlock } from "lucide-react";
import { useFleet } from "@/stores/fleet-store";
import { fmtDateTime } from "@/lib/formatters";
import { UaePlate } from "@/components/ui/uae-plate";
import { EmptyState } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { AuditAction } from "@/types";

const META: Record<AuditAction, { label: string; icon: React.ComponentType<{ className?: string }>; cls: string }> = {
  immobilise: { label: "Immobilised", icon: Lock, cls: "text-crimson bg-crimson/10" },
  "re-enable": { label: "Re-enabled", icon: Unlock, cls: "text-teal bg-teal/10" },
  message: { label: "Message sent", icon: MessageSquare, cls: "text-gold bg-gold/10" },
  returned: { label: "Marked returned", icon: Undo2, cls: "text-foreground/80 bg-line/[0.06]" },
};

export const AuditLog = memo(function AuditLog({ vehicleId, actions, limit = 12, showPlate = true }: { vehicleId?: string; actions?: AuditAction[]; limit?: number; showPlate?: boolean }) {
  const audit = useFleet((s) => s.audit);
  const vehicles = useFleet((s) => s.vehicles);
  const rows = audit.filter((a) => (!vehicleId || a.vehicleId === vehicleId) && (!actions || actions.includes(a.action))).slice(0, limit);

  if (!rows.length) return <EmptyState icon={FileClock} title="No audit entries yet" body="Immobiliser commands and agency actions are recorded here." />;

  return (
    <ol className="divide-y divide-line/[0.06]">
      <AnimatePresence initial={false}>
        {rows.map((a) => {
          const M = META[a.action];
          const v = vehicles[a.vehicleId];
          return (
            <motion.li key={a.id} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="flex items-start gap-3 py-3">
              <span className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md", M.cls)}>
                <M.icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-[13px] font-medium">{M.label}</span>
                  {showPlate && v && <UaePlate {...v.plate} size="xs" />}
                  <span className="ms-auto text-[11px] text-subtle">{fmtDateTime(a.t)}</span>
                </div>
                <p className="mt-0.5 text-[12px] text-muted">
                  <span className="text-foreground/80">{a.actor}</span> · {a.role} — {a.reason}
                </p>
                {a.commandId && <p className="mt-0.5 font-mono text-[10.5px] text-subtle">{a.commandId}</p>}
              </div>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ol>
  );
});
