"use client";

import { memo, useEffect } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { ArrowLeft, BatteryCharging, CarFront, Fuel, Gauge, MapPinOff, Route, ShieldAlert, Timer } from "lucide-react";
import { useActiveRental, useFleet, useReady, useVehicle } from "@/stores/fleet-store";
import { usePlayback } from "@/stores/playback-store";
import { fmtDuration, formatNumber } from "@/lib/formatters";
import { UaePlate } from "@/components/ui/uae-plate";
import { Avatar, EmptyState, Skeleton, VehicleStatusBadge } from "@/components/ui/primitives";
import { GlowCard } from "@/components/ui/glow-card";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Flag } from "@/components/ui/flag";
import { Ar } from "@/components/ui/ar";
import { TelemetryOverlay } from "./telemetry-overlay";
import { PlaybackBar } from "./playback-bar";
import { TripTimeline } from "./trip-timeline";
import { VehicleActions } from "./vehicle-actions";
import { VehicleTabs } from "./vehicle-tabs";
import { cn } from "@/lib/utils";

const LiveMap = dynamic(() => import("@/components/map/live-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-none" />,
});

const Header = memo(function Header({ id }: { id: string }) {
  const v = useVehicle(id)!;
  const rental = useActiveRental(id);
  const customer = useFleet((s) => (rental ? s.customers[rental.customerId] : undefined));
  const overdue = useFleet((s) => (rental ? s.now > rental.dueAt : false));
  const fuel = Math.round(v.fuelLevel * 100);
  const FuelIcon = v.isEV ? BatteryCharging : Fuel;
  const low = fuel < (v.isEV ? 40 : 25);

  return (
    <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <motion.div layoutId={`plate-${id}`} className="w-fit" transition={{ type: "spring", stiffness: 260, damping: 30 }}>
          <UaePlate {...v.plate} size="xl" />
        </motion.div>
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight md:text-[32px]">
              {v.make} {v.model}
            </h1>
            <VehicleStatusBadge status={v.status} overdue={overdue} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-muted">
            <span className="num font-mono">{v.year}</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full ring-1 ring-line/20" style={{ background: v.colorHex }} />{v.color}</span>
            <span className="num font-mono text-[11.5px]">VIN {v.vin}</span>
            <span className="num font-mono">{formatNumber(v.mileage + v.telemetry.distanceToday)} km</span>
            <span className={cn("flex items-center gap-1.5", low && "text-amber")}>
              <FuelIcon className="h-3.5 w-3.5" />
              <span className="relative h-1.5 w-14 overflow-hidden rounded-full bg-line/10"><span className={cn("absolute inset-y-0 start-0 rounded-full", low ? "bg-amber" : "bg-gold")} style={{ width: `${fuel}%` }} /></span>
              <span className="num font-mono">{fuel}%</span>
              {low && <span className="rounded-full bg-amber/10 px-2 py-px text-[10.5px] font-medium">{v.isEV ? "Low charge" : "Low fuel"}</span>}
            </span>
          </div>
          {customer && rental && (
            <div className="mt-3 flex items-center gap-2.5">
              <Avatar name={customer.name} className="h-7 w-7 text-[10px]" />
              <span className="text-[13px] font-medium">{customer.name}</span>
              {customer.nameNative ? <span className="text-[12.5px] text-muted/80">{customer.nameNative}</span> : <Ar className="text-[12.5px]">{customer.nameAr}</Ar>}
              <Flag code={customer.countryCode} />
              {customer.vip && <span className="rounded-full border border-gold/30 bg-gold/10 px-2 py-px text-[10.5px] font-semibold tracking-wide text-gold">VIP</span>}
              <span className="font-mono text-[11.5px] text-muted">{customer.phone}</span>
              <span className="font-mono text-[11px] text-subtle">{rental.contractNo}</span>
            </div>
          )}
        </div>
      </div>
      <VehicleActions vehicleId={id} />
    </div>
  );
});

const Stats = memo(function Stats({ id }: { id: string }) {
  const t = useVehicle(id)!.telemetry;
  const avg = t.speedSamples ? t.speedSum / t.speedSamples : 0;
  const items = [
    { label: "Distance today", value: t.distanceToday, unit: "km", icon: Route, decimals: 1 },
    { label: "Avg speed", value: avg, unit: "km/h", icon: Gauge, decimals: 0 },
    { label: "Idle time today", text: fmtDuration(t.idleToday * 1000), icon: Timer },
    { label: "Salik gates", value: t.salikToday, unit: `AED ${t.salikToday * 4}`, icon: CarFront, decimals: 0 },
    { label: "Geofence alerts", value: t.geofenceAlerts, unit: t.geofenceAlerts ? "UAE border" : "All clear", icon: t.geofenceAlerts ? ShieldAlert : MapPinOff, decimals: 0, danger: t.geofenceAlerts > 0 },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
      {items.map((s, i) => (
        <GlowCard key={s.label} glow={s.danger ? "crimson" : "gold"} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className={cn("p-4", s.danger && "border-crimson/30", i === 0 && "col-span-2 md:col-span-1")}>
          <div className="flex items-center justify-between">
            <p className="text-[11.5px] text-muted">{s.label}</p>
            <s.icon className={cn("h-3.5 w-3.5", s.danger ? "text-crimson" : "text-subtle")} />
          </div>
          <p className={cn("mt-2 font-display text-[24px] font-semibold leading-none tracking-tight", s.danger && "text-crimson")}>
            {s.text ?? <AnimatedNumber value={s.value!} decimals={s.decimals} />}
          </p>
          {s.unit && <p className={cn("mt-1 text-[11px]", s.danger ? "text-crimson/80" : "text-subtle")}>{s.unit}</p>}
        </GlowCard>
      ))}
    </div>
  );
});

export function VehicleDetail({ id }: { id: string }) {
  const ready = useReady();
  const exists = useFleet((s) => !!s.vehicles[id]);
  const select = usePlayback((s) => s.select);

  useEffect(() => () => select(null), [id, select]);

  if (!ready) {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-5 w-24" />
        <div className="flex items-center gap-5">
          <Skeleton className="h-[78px] w-[250px]" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-80" />
          </div>
        </div>
        <Skeleton className="h-[520px]" />
      </div>
    );
  }

  if (!exists) {
    return <EmptyState icon={CarFront} title="Vehicle not found" body="It may have been removed after a demo reset." className="py-24" />;
  }

  return (
    <div className="space-y-6">
      <Link href="/vehicles" className="inline-flex items-center gap-1.5 text-[12.5px] text-muted transition-colors hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" /> Fleet
      </Link>
      <Header id={id} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="glass relative h-[460px] overflow-hidden rounded-2xl md:h-[560px]">
          <LiveMap vehicleId={id} className="absolute inset-0" />
          <div className="pointer-events-none absolute start-3 top-3 z-[400] hidden sm:block">
            <TelemetryOverlay vehicleId={id} />
          </div>
          <div className="pointer-events-none absolute inset-x-3 bottom-3 z-[400] flex justify-center">
            <div className="w-full max-w-[640px]">
              <PlaybackBar />
            </div>
          </div>
        </div>
        <GlowCard lift={false} className="flex h-[460px] flex-col p-5 md:h-[560px]">
          <TripTimeline vehicleId={id} className="h-full" />
        </GlowCard>
      </div>
      <div className="sm:hidden">
        <TelemetryOverlay vehicleId={id} />
      </div>

      <Stats id={id} />
      <VehicleTabs vehicleId={id} />
    </div>
  );
}
