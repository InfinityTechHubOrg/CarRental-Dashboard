"use client";

import { memo, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useShallow } from "zustand/react/shallow";
import { CarFront, Gauge, MapPin } from "lucide-react";
import { useFleet, useReady, useVehicle, selectRentalByVehicle } from "@/stores/fleet-store";
import { formatAED } from "@/lib/formatters";
import { UaePlate } from "@/components/ui/uae-plate";
import { GlowCard } from "@/components/ui/glow-card";
import { EmptyState, Segmented, Skeleton, VehicleStatusBadge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

type Filter = "all" | "rented" | "overdue" | "available" | "maintenance" | "immobilised";

const VehicleCard = memo(function VehicleCard({ id, index }: { id: string; index: number }) {
  const v = useVehicle(id)!;
  const overdue = useFleet((s) => {
    const r = selectRentalByVehicle(s)[id];
    return !!r && s.now > r.dueAt;
  });
  const t = v.telemetry;
  const moving = t.speed > 0.5;
  return (
    <Link href={`/vehicles/${id}`} className="block rounded-2xl focus-visible:outline-offset-4">
      <GlowCard glow={overdue || v.status === "immobilised" ? "crimson" : "gold"} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 16) * 0.035 }} className="h-full p-5">
        <div className="flex items-start justify-between gap-3">
          <motion.div layoutId={`plate-${id}`} className="w-fit">
            <UaePlate {...v.plate} size="md" />
          </motion.div>
          <VehicleStatusBadge status={v.status} overdue={overdue} />
        </div>
        <div className="mt-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold tracking-tight">
              {v.make} {v.model}
            </p>
            <p className="mt-0.5 flex items-center gap-2 text-[11.5px] text-muted">
              <span className="h-2 w-2 rounded-full ring-1 ring-line/20" style={{ background: v.colorHex }} />
              {v.year} · {v.category}
              {v.isEV && v.fuelLevel < 0.4 && <span className="rounded-full bg-amber/10 px-1.5 text-[10px] font-medium text-amber">Low charge {Math.round(v.fuelLevel * 100)}%</span>}
            </p>
          </div>
          <p className="num shrink-0 font-mono text-[12px] text-muted">
            {formatAED(v.dailyRate, false)}<span className="text-subtle">/day</span>
          </p>
        </div>
        <div className="mt-4 flex items-center gap-3 border-t border-line/[0.06] pt-3 text-[11.5px]">
          <span className={cn("num flex items-center gap-1 font-mono", moving ? "text-teal" : "text-muted")}>
            <Gauge className="h-3.5 w-3.5" /> {Math.round(t.speed)} km/h
          </span>
          <span className="flex min-w-0 items-center gap-1 text-muted">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-gold/80" />
            <span className="truncate">{t.locationLabel}</span>
          </span>
        </div>
      </GlowCard>
    </Link>
  );
});

export function VehicleGrid() {
  const ready = useReady();
  const [filter, setFilter] = useState<Filter>("all");
  const statuses = useFleet(
    useShallow((s) => {
      const rbv = selectRentalByVehicle(s);
      return s.vehicleIds.map((id) => {
        const v = s.vehicles[id]!;
        const r = rbv[id];
        return `${id}:${v.status === "rented" && r && s.now > r.dueAt ? "overdue" : v.status}`;
      });
    }),
  );
  const parsed = useMemo(() => statuses.map((s) => s.split(":") as [string, Filter]), [statuses]);
  const ids = parsed.filter(([, st]) => filter === "all" || st === filter || (filter === "rented" && st === "overdue")).map(([id]) => id);
  const count = (f: Filter) => (f === "all" ? parsed.length : parsed.filter(([, st]) => st === f || (f === "rented" && st === "overdue")).length);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Fleet</p>
          <h1 className="mt-2 font-display text-[28px] font-semibold tracking-tight md:text-[34px]">Vehicles</h1>
        </div>
        <Segmented<Filter>
          id="fleet-filter"
          size="md"
          value={filter}
          onChange={setFilter}
          className="max-w-full overflow-x-auto"
          options={(["all", "rented", "overdue", "available", "maintenance", "immobilised"] as Filter[]).map((f) => ({
            value: f,
            label: (
              <>
                {f === "all" ? "All" : f === "rented" ? "On rental" : f[0]!.toUpperCase() + f.slice(1)}
                <span className={cn("num font-mono text-[10px]", f === "overdue" && count(f) ? "text-crimson" : "text-subtle")}>{ready ? count(f) : ""}</span>
              </>
            ),
          }))}
        />
      </header>
      {!ready ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[178px]" />)}
        </div>
      ) : ids.length === 0 ? (
        <div className="glass rounded-2xl">
          <EmptyState icon={CarFront} title="No vehicles in this state" className="py-16" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {ids.map((id, i) => (
            <VehicleCard key={id} id={id} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}
