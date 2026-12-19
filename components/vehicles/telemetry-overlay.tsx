"use client";

import { memo, useEffect, useRef, useState } from "react";
import { Compass, KeyRound, Lock, MapPin, Timer } from "lucide-react";
import { useVehicle } from "@/stores/fleet-store";
import { fmtDuration, headingLabel } from "@/lib/formatters";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { LiveDot } from "@/components/ui/primitives";
import { Ar } from "@/components/ui/ar";
import { cn } from "@/lib/utils";

function useSecondsSinceChange(value: unknown) {
  const changed = useRef(Date.now());
  const [, force] = useState(0);
  useEffect(() => {
    changed.current = Date.now();
  }, [value]);
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 500);
    return () => clearInterval(id);
  }, []);
  return Math.max(1, Math.round((Date.now() - changed.current) / 1000));
}

export const TelemetryOverlay = memo(function TelemetryOverlay({ vehicleId }: { vehicleId: string }) {
  const v = useVehicle(vehicleId);
  const since = useSecondsSinceChange(v?.telemetry);
  if (!v) return null;
  const t = v.telemetry;
  const moving = t.speed > 0.5;

  return (
    <div className="glass pointer-events-auto w-[248px] rounded-xl !bg-surface/85 p-4" aria-live="off">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-[11px] font-medium">
          {t.immobilised ? (
            <span className="flex items-center gap-1.5 text-crimson"><Lock className="h-3 w-3" /> Immobilised</span>
          ) : (
            <><LiveDot tone={moving ? "teal" : "amber"} /> <span className={moving ? "text-teal" : "text-amber"}>{moving ? "Moving" : "Stationary"}</span></>
          )}
        </span>
        <span className="num font-mono text-[10.5px] text-subtle">{since}s ago</span>
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="font-display text-[44px] font-semibold leading-none tracking-tightest">
          <AnimatedNumber value={Math.round(t.speed)} />
        </span>
        <span className="text-[12px] text-muted">km/h</span>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2.5 text-[11.5px]">
        <div>
          <dt className="flex items-center gap-1 text-muted"><Compass className="h-3 w-3" /> Heading</dt>
          <dd className="num font-mono">{Math.round(t.heading)}° {headingLabel(t.heading)}</dd>
        </div>
        <div>
          <dt className="flex items-center gap-1 text-muted"><KeyRound className="h-3 w-3" /> Ignition</dt>
          <dd className={cn("font-mono", t.ignition ? "text-teal" : "text-muted")}>{t.ignition ? "ON" : "OFF"}</dd>
        </div>
        <div className="col-span-2">
          <dt className="flex items-center gap-1 text-muted"><Timer className="h-3 w-3" /> Idle timer</dt>
          <dd className={cn("num font-mono", t.idleSeconds >= 300 ? "text-amber" : "")}>{t.speed > 0 ? "—" : fmtDuration(t.idleSeconds * 1000, true)}</dd>
        </div>
      </dl>
      <p className="mt-3 flex items-start gap-1.5 border-t border-line/[0.07] pt-3 text-[12px] leading-snug">
        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
        <span>
          {t.locationLabel}
          <br />
          <Ar className="text-[11.5px]">{t.locationLabelAr}</Ar>
        </span>
      </p>
    </div>
  );
});
