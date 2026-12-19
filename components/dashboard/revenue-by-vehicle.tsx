"use client";

import { memo, useMemo, useState } from "react";
import Link from "next/link";
import { motion, LayoutGroup } from "framer-motion";
import { BarChart3, Table2 } from "lucide-react";
import { GlowCard } from "@/components/ui/glow-card";
import { Segmented, SectionTitle } from "@/components/ui/primitives";
import { UaePlate } from "@/components/ui/uae-plate";
import { useWeeklyRevenue } from "@/lib/hooks/use-fleet-derived";
import { useFleet } from "@/stores/fleet-store";
import { formatAED, formatNumber } from "@/lib/formatters";

export const RevenueByVehicle = memo(function RevenueByVehicle() {
  const [view, setView] = useState<"chart" | "table">("chart");
  const { byVehicle } = useWeeklyRevenue("sat");
  const vehicleIds = useFleet((s) => s.vehicleIds);
  // Static fields only — read once per fleet reset so telemetry ticks don't re-render.
  const staticMeta = useMemo(() => {
    const meta = useFleet.getState().vehicles;
    return Object.fromEntries(vehicleIds.map((id) => [id, { name: `${meta[id]!.make} ${meta[id]!.model}`, plate: meta[id]!.plate, rate: meta[id]!.dailyRate }]));
  }, [vehicleIds]);

  const top = useMemo(
    () =>
      Object.entries(byVehicle)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([id, amount]) => ({ id, amount, ...staticMeta[id]! })),
    [byVehicle, staticMeta],
  );
  const max = top[0]?.amount ?? 1;

  return (
    <GlowCard className="flex h-full flex-col p-6">
      <SectionTitle
        eyebrow="Trailing 7 days"
        title="Revenue by vehicle"
        right={
          <Segmented
            id="rbv-view"
            value={view}
            onChange={setView}
            options={[
              { value: "chart", label: <><BarChart3 className="h-3 w-3" /> Ranked</> },
              { value: "table", label: <><Table2 className="h-3 w-3" /> Table</> },
            ]}
          />
        }
      />
      <div className="mt-5 flex-1">
        {view === "chart" ? (
          <LayoutGroup id="rbv">
            <ol className="space-y-3">
              {top.map((v, i) => (
                <motion.li key={v.id} layout transition={{ type: "spring", stiffness: 300, damping: 30 }} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}>
                  <Link href={`/vehicles/${v.id}`} className="group block rounded-md focus-visible:outline-offset-4">
                    <div className="mb-1.5 flex items-center gap-2.5">
                      <span className="num w-4 font-mono text-[11px] text-subtle">{i + 1}</span>
                      <span className="truncate text-[12.5px] font-medium transition-colors group-hover:text-gold">{v.name}</span>
                      <UaePlate {...v.plate} size="xs" className="hidden sm:inline-flex" />
                      <span className="num ms-auto font-mono text-[12px]">{formatAED(v.amount, false)}</span>
                    </div>
                    <div className="ms-6 h-1.5 overflow-hidden rounded-full bg-line/[0.05]">
                      <motion.div
                        className="h-full rounded-full"
                        style={{ background: i === 0 ? "rgb(var(--gold))" : `rgb(var(--gold) / ${0.75 - i * 0.06})` }}
                        initial={{ width: 0 }}
                        animate={{ width: `${(v.amount / max) * 100}%` }}
                        transition={{ type: "spring", stiffness: 80, damping: 18, delay: 0.1 + i * 0.04 }}
                      />
                    </div>
                  </Link>
                </motion.li>
              ))}
            </ol>
          </LayoutGroup>
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="text-start text-[11px] text-muted">
                  <th className="pb-2 text-start font-medium">#</th>
                  <th className="pb-2 text-start font-medium">Vehicle</th>
                  <th className="pb-2 text-end font-medium">Daily rate</th>
                  <th className="pb-2 text-end font-medium">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/[0.05]">
                {top.map((v, i) => (
                  <motion.tr key={v.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }}>
                    <td className="num py-2 font-mono text-subtle">{i + 1}</td>
                    <td className="py-2">
                      <Link href={`/vehicles/${v.id}`} className="flex items-center gap-2 hover:text-gold">
                        <UaePlate {...v.plate} size="xs" />
                        <span className="truncate">{v.name}</span>
                      </Link>
                    </td>
                    <td className="num py-2 text-end font-mono text-muted">{formatNumber(v.rate)}</td>
                    <td className="num py-2 text-end font-mono">{formatAED(v.amount, false)}</td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </GlowCard>
  );
});
