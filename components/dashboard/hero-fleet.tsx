"use client";

import { memo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { GlowCard } from "@/components/ui/glow-card";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { LiveDot } from "@/components/ui/primitives";
import { useFleetCounts, type FleetCounts } from "@/lib/hooks/use-fleet-derived";
import { cn } from "@/lib/utils";

const SEGMENTS = [
  { key: "rented", label: "Rented out", color: "rgb(var(--gold))", dot: "bg-gold" },
  { key: "overdue", label: "Overdue", color: "rgb(var(--crimson))", dot: "bg-crimson" },
  { key: "immobilised", label: "Immobilised", color: "rgb(var(--crimson) / 0.5)", dot: "bg-crimson/50" },
  { key: "maintenance", label: "Maintenance", color: "rgb(var(--amber))", dot: "bg-amber" },
  { key: "available", label: "Available", color: "rgb(var(--line) / 0.16)", dot: "bg-line/30" },
] as const;

function Gauge({ counts }: { counts: FleetCounts }) {
  const reduce = useReducedMotion();
  const total = counts.total;
  const cx = 130;
  const cy = 130;
  const r = 108;
  const startAngle = -220;
  const sweep = 260;
  const gap = 2.2;
  const per = sweep / total;
  const order = SEGMENTS.flatMap((s) => Array.from({ length: counts[s.key] }, () => s));
  const polar = (a: number, rr: number) => [cx + rr * Math.cos((a * Math.PI) / 180), cy + rr * Math.sin((a * Math.PI) / 180)] as const;

  return (
    <svg viewBox="0 0 260 220" className="w-full max-w-[340px]" aria-hidden>
      {order.map((s, i) => {
        const a0 = startAngle + i * per + gap / 2;
        const a1 = a0 + per - gap;
        const [x0, y0] = polar(a0, r);
        const [x1, y1] = polar(a1, r);
        const [x2, y2] = polar(a1, r - 18);
        const [x3, y3] = polar(a0, r - 18);
        const d = `M${x0},${y0} A${r},${r} 0 0 1 ${x1},${y1} L${x2},${y2} A${r - 18},${r - 18} 0 0 0 ${x3},${y3} Z`;
        return (
          <motion.path
            key={i}
            d={d}
            fill={s.color}
            className="transition-[fill] duration-500"
            initial={reduce ? false : { opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: reduce ? 0 : 0.15 + i * 0.022, duration: 0.4, ease: "easeOut" }}
            style={{ transformOrigin: `${cx}px ${cy}px` }}
          />
        );
      })}
      {/* inner hairline */}
      <path
        d={(() => {
          const [ax, ay] = polar(startAngle, r - 30);
          const [bx, by] = polar(startAngle + sweep, r - 30);
          return `M${ax},${ay} A${r - 30},${r - 30} 0 1 1 ${bx},${by}`;
        })()}
        fill="none"
        stroke="rgb(var(--line) / 0.08)"
        strokeDasharray="1 5"
      />
    </svg>
  );
}

export const HeroFleet = memo(function HeroFleet() {
  const counts = useFleetCounts();
  const onRoad = counts.rented + counts.overdue + counts.immobilised;
  const utilisation = onRoad / counts.total;

  return (
    <GlowCard className="flex h-full flex-col overflow-hidden p-6 md:p-7">
      <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-gold/[0.12] blur-[80px]" />
      <div className="relative flex items-start justify-between">
        <div>
          <p className="eyebrow">Vehicles on the road</p>
          <p className="mt-1 text-[12.5px] text-muted">Live from telematics</p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-teal/20 bg-teal/[0.07] px-2.5 py-1 text-[11px] font-medium text-teal">
          <LiveDot /> Live
        </span>
      </div>

      <div className="relative mx-auto mt-2 flex w-full max-w-[340px] items-center justify-center">
        <Gauge counts={counts} />
        <div className="absolute inset-x-0 top-[34%] text-center" aria-live="polite">
          <p className="font-display text-[64px] font-semibold leading-none tracking-tightest">
            <AnimatedNumber value={onRoad} />
          </p>
          <p className="mt-1.5 text-[13px] text-muted">
            of <span className="num font-mono text-foreground">{counts.total}</span> vehicles
          </p>
          <p className="num mt-3 font-mono text-[11px] text-gold">{Math.round(utilisation * 100)}% utilisation</p>
        </div>
      </div>

      <div className="relative mt-auto grid grid-cols-2 gap-x-6 gap-y-3 border-t border-line/[0.06] pt-5 sm:grid-cols-4">
        {(["rented", "available", "maintenance", "overdue"] as const).map((k) => {
          const s = SEGMENTS.find((x) => x.key === k)!;
          const value = k === "overdue" ? counts.overdue + counts.immobilised : counts[k];
          return (
            <div key={k}>
              <div className="flex items-center gap-2">
                <span className={cn("h-1.5 w-1.5 rounded-full", s.dot)} />
                <span className="text-[11.5px] text-muted">{s.label}</span>
              </div>
              <p className={cn("mt-1 font-display text-[22px] font-semibold tracking-tight", k === "overdue" && value > 0 && "text-crimson")}>
                <AnimatedNumber value={value} />
              </p>
            </div>
          );
        })}
      </div>
    </GlowCard>
  );
});
