"use client";

import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { useFleet, selectRentalByVehicle } from "@/stores/fleet-store";
import { gstDay, gstWeekday } from "@/lib/formatters";
import { SIM_CONFIG } from "@/lib/config";
import type { LedgerKind } from "@/types";

const DAY = 86_400_000;

export type WeekMode = "sat" | "mon";

export interface DayRevenue {
  key: number;
  label: string;
  total: number;
  rental: number;
  fine: number;
  extra: number;
  lastWeek: number;
  isToday: boolean;
  isFuture: boolean;
}

export function useWeeklyRevenue(mode: WeekMode) {
  const ledger = useFleet((s) => s.ledger);
  const now = useFleet((s) => s.now);
  // Re-aggregate only when the ledger changes or the day rolls over.
  const today = gstDay(now);
  const minuteBucket = Math.floor(now / 60_000);

  return useMemo(() => {
    const wd = gstWeekday(now);
    const offset = mode === "sat" ? (wd + 1) % 7 : (wd + 6) % 7;
    const weekStart = today - offset;
    const labels = mode === "sat" ? ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const days: DayRevenue[] = labels.map((label, i) => ({
      key: weekStart + i,
      label,
      total: 0,
      rental: 0,
      fine: 0,
      extra: 0,
      lastWeek: 0,
      isToday: weekStart + i === today,
      isFuture: weekStart + i > today,
    }));
    // byVehicle / breakdown cover the trailing 7 days so they stay meaningful early in the week.
    const byVehicle: Record<string, number> = {};
    const breakdown: Record<LedgerKind, number> = { rental: 0, fine: 0, extra: 0 };
    let total = 0;
    let lastWeekToDate = 0;
    const lastWeekCutoff = now - 7 * DAY;

    for (const e of ledger) {
      const d = gstDay(e.t);
      const idx = d - weekStart;
      if (e.t > lastWeekCutoff) {
        breakdown[e.kind] += e.amount;
        byVehicle[e.vehicleId] = (byVehicle[e.vehicleId] ?? 0) + e.amount;
      }
      if (idx >= 0 && idx < 7) {
        const day = days[idx]!;
        day.total += e.amount;
        day[e.kind] += e.amount;
        total += e.amount;
      } else if (idx >= -7 && idx < 0) {
        days[idx + 7]!.lastWeek += e.amount;
        if (e.t <= lastWeekCutoff) lastWeekToDate += e.amount;
      }
    }
    const delta = lastWeekToDate > 0 ? (total - lastWeekToDate) / lastWeekToDate : 0;
    return { days, total, delta, lastWeekToDate, byVehicle, breakdown };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ledger, today, mode, minuteBucket]);
}

export interface FleetCounts {
  total: number;
  rented: number;
  overdue: number;
  available: number;
  maintenance: number;
  immobilised: number;
}

export function useFleetCounts(): FleetCounts {
  return useFleet(
    useShallow((s) => {
      const rbv = selectRentalByVehicle(s);
      const c = { total: s.vehicleIds.length, rented: 0, overdue: 0, available: 0, maintenance: 0, immobilised: 0 };
      for (const id of s.vehicleIds) {
        const v = s.vehicles[id]!;
        if (v.status === "available") c.available++;
        else if (v.status === "maintenance") c.maintenance++;
        else if (v.status === "immobilised") c.immobilised++;
        else if (rbv[id] && s.now > rbv[id]!.dueAt) c.overdue++;
        else c.rented++;
      }
      return c;
    }),
  );
}

/** Vehicles whose rental has expired AND which have been stationary for >= 5 min (or are immobilised). */
export function useOverdueIdleIds() {
  return useFleet(
    useShallow((s) => {
      const rbv = selectRentalByVehicle(s);
      const ids: string[] = [];
      for (const id of s.vehicleIds) {
        const r = rbv[id];
        const v = s.vehicles[id]!;
        if (!r || s.now <= r.dueAt) continue;
        const idle = v.telemetry.speed === 0 && v.telemetry.idleSeconds >= SIM_CONFIG.idleThresholdSec;
        if (idle || v.telemetry.immobilised) ids.push(id);
      }
      return ids.sort((a, b) => rbv[a]!.dueAt - rbv[b]!.dueAt);
    }),
  );
}
