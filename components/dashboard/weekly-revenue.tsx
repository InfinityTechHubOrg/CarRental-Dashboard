"use client";

import { memo, useState } from "react";
import { Area, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, ReferenceLine } from "recharts";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { GlowCard } from "@/components/ui/glow-card";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Segmented } from "@/components/ui/primitives";
import { useWeeklyRevenue, type WeekMode, type DayRevenue } from "@/lib/hooks/use-fleet-derived";
import { formatCompactAED, formatNumber } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { ChartTooltipCard } from "./chart-tooltip";

function TooltipContent({ active, payload }: { active?: boolean; payload?: { payload: DayRevenue }[] }) {
  if (!active || !payload?.length) return null;
  const d = payload[0]!.payload;
  return (
    <ChartTooltipCard
      title={`${d.label}${d.isToday ? " · today" : ""}`}
      rows={[
        { label: "This week", value: d.total, color: "rgb(var(--gold))" },
        { label: "Last week", value: d.lastWeek, color: "rgb(var(--muted))" },
      ]}
    />
  );
}

export const WeeklyRevenue = memo(function WeeklyRevenue() {
  const [mode, setMode] = useState<WeekMode>("sat");
  const { days, total, delta } = useWeeklyRevenue(mode);
  const up = delta >= 0;
  const data = days.map((d) => ({ ...d, current: d.isFuture ? null : Math.round(d.total) }));
  const todayLabel = days.find((d) => d.isToday)?.label;

  return (
    <GlowCard className="flex h-full flex-col p-6 md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Weekly revenue</p>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-[15px] font-medium text-muted">AED</span>
            <span className="font-display text-[44px] font-semibold leading-none tracking-tightest md:text-[52px]">
              <AnimatedNumber value={total} format={(v) => formatNumber(v, 0)} />
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2 text-[12.5px]">
            <span className={cn("num inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono text-[11.5px]", up ? "bg-teal/10 text-teal" : "bg-crimson/10 text-crimson")}>
              {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {Math.abs(delta * 100).toFixed(1)}%
            </span>
            <span className="text-muted">vs same point last week</span>
          </div>
        </div>
        <Segmented<WeekMode>
          id="week-mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: "sat", label: "Sat – Fri" },
            { value: "mon", label: "Mon – Sun" },
          ]}
        />
      </div>

      <div className="mt-6 h-[220px] flex-1 md:min-h-[220px]" role="img" aria-label={`Daily revenue chart, week total ${formatCompactAED(total)}`}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 10, right: 6, left: -8, bottom: 0 }}>
            <defs>
              <linearGradient id="rev-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgb(var(--gold))" stopOpacity={0.32} />
                <stop offset="100%" stopColor="rgb(var(--gold))" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="rgb(var(--line) / 0.06)" />
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "rgb(var(--muted))", fontSize: 11 }} dy={6} />
            <YAxis axisLine={false} tickLine={false} width={52} tick={{ fill: "rgb(var(--subtle))", fontSize: 10.5, fontFamily: "var(--font-mono)" }} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
            {todayLabel && <ReferenceLine x={todayLabel} stroke="rgb(var(--gold) / 0.35)" strokeDasharray="2 4" />}
            <Tooltip content={<TooltipContent />} cursor={{ stroke: "rgb(var(--line) / 0.15)" }} animationDuration={220} animationEasing="ease-out" />
            <Line type="monotone" dataKey="lastWeek" stroke="rgb(var(--muted) / 0.55)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} animationDuration={1200} isAnimationActive />
            <Area
              type="monotone"
              dataKey="current"
              stroke="rgb(var(--gold))"
              strokeWidth={2.25}
              fill="url(#rev-fill)"
              connectNulls={false}
              dot={false}
              activeDot={{ r: 4.5, fill: "rgb(var(--gold))", stroke: "rgb(var(--background))", strokeWidth: 2 }}
              animationDuration={1400}
              animationEasing="ease-out"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 flex items-center gap-5 text-[11.5px] text-muted">
        <span className="flex items-center gap-2"><span className="h-0.5 w-4 rounded bg-gold" /> This week</span>
        <span className="flex items-center gap-2"><span className="h-0 w-4 border-t border-dashed border-muted" /> Last week</span>
      </div>
    </GlowCard>
  );
});
