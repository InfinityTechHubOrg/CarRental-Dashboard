"use client";

import { memo, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Gauge, MapPin, PauseCircle, Route } from "lucide-react";
import { useFleet } from "@/stores/fleet-store";
import { usePlayback } from "@/stores/playback-store";
import { getTrips } from "@/lib/mock/trips";
import { fmtDate, fmtTime, fmtWeekday, formatNumber } from "@/lib/formatters";
import { EmptyState, Segmented } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export function useVehicleTrips(vehicleId: string) {
  const anchor = useFleet((s) => s.anchor);
  return useMemo(() => (anchor ? getTrips(vehicleId, anchor) : []), [vehicleId, anchor]);
}

export const TripTimeline = memo(function TripTimeline({ vehicleId, className }: { vehicleId: string; className?: string }) {
  const [range, setRange] = useState<"24h" | "7d">("24h");
  const trips = useVehicleTrips(vehicleId);
  const anchor = useFleet((s) => s.anchor);
  const selected = usePlayback((s) => s.trip?.id);
  const select = usePlayback((s) => s.select);

  const list = useMemo(() => trips.filter((t) => (range === "24h" ? anchor - t.startAt < 86_400_000 : true)), [trips, range, anchor]);
  const totalKm = list.reduce((s, t) => s + t.distanceKm, 0);

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Recent travel history</p>
          <p className="num mt-1 text-[12px] text-muted">
            {list.length} trips · <span className="font-mono">{formatNumber(totalKm, 1)}</span> km
          </p>
        </div>
        <Segmented id={`trip-range-${vehicleId}`} value={range} onChange={setRange} options={[{ value: "24h", label: "24h" }, { value: "7d", label: "7 days" }]} />
      </div>

      <div className="relative mt-4 min-h-0 flex-1 overflow-y-auto pe-1 scrollbar-thin">
        {list.length === 0 ? (
          <EmptyState icon={Route} title="No trips in this window" body="Switch to 7 days to see earlier journeys." />
        ) : (
          <ol className="relative space-y-2 before:absolute before:inset-y-3 before:start-[7px] before:w-px before:bg-line/[0.08]">
            {list.map((t, i) => {
              const active = selected === t.id;
              const showDay = i === 0 || fmtDate(list[i - 1]!.startAt) !== fmtDate(t.startAt);
              return (
                <li key={t.id}>
                  {showDay && range === "7d" && <p className="mb-1.5 ms-6 mt-3 text-[10.5px] font-medium uppercase tracking-[0.12em] text-subtle first:mt-0">{fmtWeekday(t.startAt)} · {fmtDate(t.startAt)}</p>}
                  <motion.button
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: Math.min(i, 10) * 0.035 }}
                    onClick={() => select(active ? null : t)}
                    aria-pressed={active}
                    className={cn(
                      "relative w-full rounded-xl border p-3 ps-7 text-start transition-colors",
                      active ? "border-teal/40 bg-teal/[0.07]" : "border-transparent hover:border-line/[0.07] hover:bg-line/[0.03]",
                    )}
                  >
                    <span className={cn("absolute start-[3px] top-4 h-2.5 w-2.5 rounded-full border-2 border-background", active ? "bg-teal" : "bg-gold/70")} />
                    <div className="num flex items-center justify-between font-mono text-[11.5px]">
                      <span>
                        {fmtTime(t.startAt)} – {fmtTime(t.endAt)}
                      </span>
                      <span className={active ? "text-teal" : "text-muted"}>{formatNumber(t.distanceKm, 1)} km</span>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-[12px]">
                      <span className="truncate">{t.from.split(",").pop()?.trim()}</span>
                      <ArrowRight className="h-3 w-3 shrink-0 text-subtle" />
                      <span className="truncate">{t.to.split(",").pop()?.trim()}</span>
                    </p>
                    <div className="mt-1.5 flex items-center gap-3 text-[10.5px] text-muted">
                      <span className="flex items-center gap-1"><Gauge className="h-3 w-3" /> max {Math.round(t.maxSpeed)} km/h</span>
                      <span className="flex items-center gap-1"><PauseCircle className="h-3 w-3" /> {t.idleStops} idle stop{t.idleStops === 1 ? "" : "s"}</span>
                    </div>
                    {t.stops?.map((s) => (
                      <p key={s.en} className="mt-1.5 flex items-center gap-1.5 text-[11px] text-amber">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="num">Stopped {s.minutes} min at {s.en}</span>
                        <bdi lang="ar" dir="rtl" className="text-amber/70">{s.ar}</bdi>
                      </p>
                    ))}
                  </motion.button>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
});
