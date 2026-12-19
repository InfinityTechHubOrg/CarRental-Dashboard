"use client";

import { memo } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { GlowCard } from "@/components/ui/glow-card";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { useWeeklyRevenue } from "@/lib/hooks/use-fleet-derived";
import { formatAED, formatCompactAED } from "@/lib/formatters";
import { ChartTooltipCard } from "./chart-tooltip";

const PARTS = [
  { key: "rental", label: "Rental fees", color: "rgb(var(--gold))" },
  { key: "fine", label: "Fines & penalties", color: "rgb(var(--crimson) / 0.8)" },
  { key: "extra", label: "Extras", color: "rgb(var(--muted) / 0.55)" },
] as const;

export const RevenueBreakdown = memo(function RevenueBreakdown() {
  const { breakdown } = useWeeklyRevenue("sat");
  const data = PARTS.map((p) => ({ ...p, value: Math.round(breakdown[p.key]) }));
  const total = breakdown.rental + breakdown.fine + breakdown.extra;

  return (
    <GlowCard className="flex h-full flex-col p-6">
      <p className="eyebrow">Revenue mix · trailing 7 days</p>
      <div className="relative mx-auto my-4 h-[168px] w-[168px]">
        <ResponsiveContainer>
          <PieChart>
            <Pie data={data} dataKey="value" innerRadius={58} outerRadius={78} paddingAngle={2.5} stroke="none" startAngle={90} endAngle={-270} animationDuration={1100} cornerRadius={3}>
              {data.map((d) => (
                <Cell key={d.key} fill={d.color} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <ChartTooltipCard title={String(payload[0]!.name)} rows={[{ label: "Amount", value: Number(payload[0]!.value), color: String(payload[0]!.payload.color) }]} />
                ) : null
              }
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[10.5px] text-muted">Total</span>
          <span className="font-display text-[18px] font-semibold tracking-tight">
            <AnimatedNumber value={total} format={(v) => formatCompactAED(v)} />
          </span>
        </div>
      </div>
      <ul className="mt-auto space-y-2.5">
        {data.map((d) => (
          <li key={d.key} className="flex items-center gap-2.5 text-[12.5px]">
            <span className="h-2 w-2 rounded-sm" style={{ background: d.color }} />
            <span className="text-muted">{d.label}</span>
            <span className="num ms-auto font-mono">{formatAED(d.value, false)}</span>
            <span className="num w-10 text-end font-mono text-[11px] text-subtle">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </GlowCard>
  );
});
