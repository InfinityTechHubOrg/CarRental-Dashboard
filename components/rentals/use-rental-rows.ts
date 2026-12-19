"use client";

import { useMemo } from "react";
import { useFleet, selectFinesByRental } from "@/stores/fleet-store";
import { amountPaid, daysElapsed, overdueMs, rentalFinance, rentalProgress, rentalStatus } from "@/lib/simulation/rental-math";
import { gstDay } from "@/lib/formatters";
import type { Customer, Emirate, Plate, Rental, RentalStatus, VehicleCategory, Branch } from "@/types";

export interface RentalRow {
  id: string;
  rental: Rental;
  customer: Customer;
  vehicle: { id: string; name: string; category: VehicleCategory; plate: Plate; colorHex: string };
  emirate: Emirate;
  branch: Branch;
  status: RentalStatus;
  startAt: number;
  dueAt: number;
  days: number;
  progress: number;
  dailyRate: number;
  paid: number;
  balance: number;
  deposit: number;
  fineTotal: number;
  fineCount: number;
  finesUnpaid: number;
  overdue: number;
  docScore: number;
}

const BUCKET = 5000;

/** Table rows, rebuilt when data changes or every 5s of sim time. Live cells tick independently. */
export function useRentalRows() {
  const rentals = useFleet((s) => s.rentals);
  const rentalIds = useFleet((s) => s.rentalIds);
  const customers = useFleet((s) => s.customers);
  const fines = useFleet((s) => s.fines);
  const vehicleIds = useFleet((s) => s.vehicleIds);
  const bucket = useFleet((s) => Math.floor(s.now / BUCKET));

  const vehicleMeta = useMemo(() => {
    const vs = useFleet.getState().vehicles;
    return Object.fromEntries(vehicleIds.map((id) => [id, { id, name: `${vs[id]!.make} ${vs[id]!.model}`, category: vs[id]!.category, plate: vs[id]!.plate, colorHex: vs[id]!.colorHex }]));
  }, [vehicleIds]);

  return useMemo(() => {
    const now = bucket * BUCKET;
    const fbr = selectFinesByRental({ fines });
    return rentalIds.map((id): RentalRow => {
      const r = rentals[id]!;
      const v = vehicleMeta[r.vehicleId]!;
      const f = rentalFinance(r, fbr[id] ?? [], now);
      return {
        id,
        rental: r,
        customer: customers[r.customerId]!,
        vehicle: v,
        emirate: v.plate.emirate,
        branch: r.pickupBranch,
        status: rentalStatus(r, now),
        startAt: r.startAt,
        dueAt: r.dueAt,
        days: daysElapsed(r, now),
        progress: rentalProgress(r, now),
        dailyRate: r.dailyRate,
        paid: amountPaid(r),
        balance: f.balance,
        deposit: r.deposit,
        fineTotal: f.finesTotal,
        fineCount: f.fineCount,
        finesUnpaid: f.finesUnpaid,
        overdue: r.returnedAt ? 0 : overdueMs(r, now),
        docScore: r.documents.reduce((s, d) => s + (d.status === "verified" ? 0 : d.status === "pending" ? 1 : 3), 0),
      };
    });
  }, [rentals, rentalIds, customers, fines, vehicleMeta, bucket]);
}

export function useRentalSummary(rows: RentalRow[]) {
  const ledger = useFleet((s) => s.ledger);
  const day = useFleet((s) => gstDay(s.now));
  const collectedToday = useMemo(() => ledger.reduce((s, e) => (gstDay(e.t) === day ? s + e.amount : s), 0), [ledger, day]);
  const active = rows.filter((r) => r.status !== "completed");
  return {
    active: active.length,
    outstanding: active.reduce((s, r) => s + r.finesUnpaid, 0),
    overdueCount: active.filter((r) => r.status === "overdue").length,
    overdueValue: active.reduce((s, r) => s + (r.status === "overdue" ? r.finesUnpaid : 0), 0),
    dueSoon: active.filter((r) => r.status === "due-soon").length,
    collectedToday,
  };
}
