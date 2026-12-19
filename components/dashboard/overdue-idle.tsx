"use client";

import { memo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Lock, MapPin, Phone, ShieldAlert, ShieldCheck, Unlock } from "lucide-react";
import { useActiveRental, useFleet, useRentalFines, useVehicle } from "@/stores/fleet-store";
import { useOverdueIdleIds } from "@/lib/hooks/use-fleet-derived";
import { overduePenalty } from "@/lib/simulation/rental-math";
import { fmtDuration, formatAED } from "@/lib/formatters";
import { UaePlate } from "@/components/ui/uae-plate";
import { Ar } from "@/components/ui/ar";
import { Button } from "@/components/ui/button";
import { EmptyState, LiveDot } from "@/components/ui/primitives";
import { MiniMap } from "@/components/map/mini-map";
import { ImmobiliseDialog, ReEnableDialog } from "@/components/vehicles/immobiliser-dialogs";
import { AuditLog } from "@/components/vehicles/audit-log";
import { cn } from "@/lib/utils";

const OverdueIdleCard = memo(function OverdueIdleCard({ vehicleId }: { vehicleId: string }) {
  const v = useVehicle(vehicleId)!;
  const rental = useActiveRental(vehicleId);
  const customer = useFleet((s) => (rental ? s.customers[rental.customerId] : undefined));
  const now = useFleet((s) => s.now);
  const fines = useRentalFines(rental?.id);
  const [dlg, setDlg] = useState<"disable" | "enable" | null>(null);
  if (!rental || !customer) return null;

  const t = v.telemetry;
  const locked = t.immobilised;
  const accrued = overduePenalty(rental, now) + fines.filter((f) => f.status === "unpaid").reduce((s, f) => s + f.amount, 0);
  const canDisable = !locked && t.speed === 0 && t.idleSeconds >= 300;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 24, scale: 0.96, transition: { duration: 0.3 } }}
      transition={{ type: "spring", stiffness: 320, damping: 30 }}
      className={cn(
        "relative flex flex-col overflow-hidden rounded-xl border bg-surface/60 sm:flex-row",
        locked ? "border-crimson/40" : "border-line/[0.08]",
      )}
      aria-label={`${v.make} ${v.model} overdue and idle`}
    >
      <div className="relative h-36 shrink-0 sm:h-auto sm:w-[38%]">
        <MiniMap lat={t.lat} lng={t.lng} heading={t.heading} tone={locked ? "crimson" : "gold"} className="absolute inset-0 rounded-none" />
        {locked && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/40 backdrop-blur-[1px]">
            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-crimson/40 bg-crimson/20 text-crimson shadow-[0_0_24px_rgb(var(--crimson)/0.5)]">
              <Lock className="h-5 w-5" />
            </span>
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-4">
        <div className="flex items-start gap-3">
          <UaePlate {...v.plate} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-semibold">
              {v.make} {v.model}
            </p>
            <p className="truncate text-[12px] text-muted">
              {customer.name} · {customer.nationality}
            </p>
          </div>
          <Link href={`/vehicles/${v.id}`} className="ms-auto rounded-md p-1 text-muted hover:bg-line/5 hover:text-foreground" aria-label="Open vehicle">
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <a href={`tel:${customer.phone.replace(/\s/g, "")}`} className="mt-2 inline-flex w-fit items-center gap-1.5 font-mono text-[11.5px] text-muted hover:text-gold">
          <Phone className="h-3 w-3" /> {customer.phone}
          {customer.unreachable && <span className="rounded-full bg-crimson/10 px-1.5 py-px font-sans text-[10px] font-medium text-crimson">Unreachable</span>}
        </a>

        <dl className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-lg bg-crimson/[0.08] px-2.5 py-2">
            <dt className="text-[10px] uppercase tracking-wider text-crimson/80">Overdue</dt>
            <dd className="num mt-0.5 font-mono text-[12.5px] font-medium text-crimson">{fmtDuration(now - rental.dueAt, true)}</dd>
          </div>
          <div className="rounded-lg bg-amber/[0.08] px-2.5 py-2">
            <dt className="text-[10px] uppercase tracking-wider text-amber/80">Idle</dt>
            <dd className="num mt-0.5 font-mono text-[12.5px] font-medium text-amber">{fmtDuration(t.idleSeconds * 1000, true)}</dd>
          </div>
          <div className="rounded-lg bg-line/[0.04] px-2.5 py-2">
            <dt className="text-[10px] uppercase tracking-wider text-muted">Accrued</dt>
            <dd className="num mt-0.5 font-mono text-[12.5px] font-medium">{formatAED(accrued, false)}</dd>
          </div>
        </dl>

        <p className="mt-3 flex items-center gap-1.5 truncate text-[12px] text-muted">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-gold" /> <span className="truncate">{t.locationLabel}</span>
        </p>
        <p className="mt-0.5 truncate ps-5 text-[11.5px]">
          <Ar>{t.locationLabelAr}</Ar>
        </p>

        <div className="mt-4">
          {locked ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="flex items-center gap-1.5 text-[12px] font-medium text-crimson">
                <Lock className="h-3.5 w-3.5" /> Restart locked — agency authorisation required
              </p>
              <Button size="sm" variant="outline" className="ms-auto" onClick={() => setDlg("enable")}>
                <Unlock className="h-3.5 w-3.5" /> Re-enable
              </Button>
            </div>
          ) : (
            <Button variant="danger" size="md" magnetic className="w-full" disabled={!canDisable} onClick={() => setDlg("disable")}>
              <Lock className="h-4 w-4" /> Disable vehicle (immobilise)
            </Button>
          )}
        </div>
      </div>

      <ImmobiliseDialog vehicleId={v.id} open={dlg === "disable"} onOpenChange={(o) => setDlg(o ? "disable" : null)} />
      <ReEnableDialog vehicleId={v.id} open={dlg === "enable"} onOpenChange={(o) => setDlg(o ? "enable" : null)} />
    </motion.article>
  );
});

export function OverdueIdleSection() {
  const ids = useOverdueIdleIds();
  const active = ids.length;

  return (
    <section aria-labelledby="overdue-title" className="relative">
      <div aria-hidden className="pointer-events-none absolute -inset-px rounded-[20px] bg-gradient-to-br from-crimson/40 via-amber/20 to-crimson/10 opacity-70" />
      <div aria-hidden className={cn("pointer-events-none absolute -inset-3 rounded-[28px] bg-crimson/10 blur-2xl", active && "animate-glow-pulse")} />
      <div className="relative rounded-[19px] bg-background/95 p-5 md:p-7">
        <div className="flex flex-wrap items-start gap-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-crimson/30 bg-crimson/10 text-crimson">
            <ShieldAlert className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 id="overdue-title" className="font-display text-[18px] font-semibold tracking-tight md:text-[20px]">
                Overdue &amp; Idle — Action required
              </h2>
              <motion.span key={active} initial={{ scale: 0.6 }} animate={{ scale: 1 }} className={cn("num rounded-full px-2 py-0.5 font-mono text-[11.5px] font-semibold", active ? "bg-crimson text-white" : "bg-line/[0.06] text-muted")}>
                {active}
              </motion.span>
            </div>
            <p className="mt-1 text-[12.5px] text-muted">Rental period has passed and the vehicle has been stationary for 5+ continuous minutes. Disable is only available while stationary.</p>
          </div>
          <span className="flex items-center gap-2 rounded-full border border-line/[0.08] px-3 py-1 text-[11px] text-muted">
            <LiveDot tone="amber" /> Demo — simulated telematics commands
          </span>
        </div>

        <div className="mt-6 grid gap-6 xl:grid-cols-12">
          <div className="xl:col-span-8" aria-live="polite">
            {active === 0 ? (
              <EmptyState icon={ShieldCheck} title="No vehicles need action" body="Overdue vehicles that stop for 5+ minutes will appear here. Use Demo → Force overdue + idle to try it." className="rounded-xl border border-dashed border-line/10" />
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                <AnimatePresence mode="popLayout">
                  {ids.map((id) => (
                    <OverdueIdleCard key={id} vehicleId={id} />
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
          <div className="xl:col-span-4">
            <div className="h-full rounded-xl border border-line/[0.07] bg-surface/40 p-4">
              <div className="mb-1 flex items-center justify-between">
                <p className="eyebrow">Immobiliser audit log</p>
              </div>
              <div className="max-h-[380px] overflow-y-auto scrollbar-thin">
                <AuditLog actions={["immobilise", "re-enable"]} limit={10} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
