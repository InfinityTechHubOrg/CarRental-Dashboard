import { SIM_CONFIG } from "@/lib/config";
import type { Fine, Rental, RentalStatus } from "@/types";

const MIN = 60_000;
const DAY = 86_400_000;

export function rentalStatus(r: Rental, now: number): RentalStatus {
  if (r.returnedAt) return "completed";
  if (now > r.dueAt) return "overdue";
  if (r.dueAt - now <= 2 * 60 * MIN) return "due-soon";
  return "active";
}

export function overdueMs(r: Rental, now: number) {
  if (r.returnedAt) return Math.max(0, r.returnedAt - r.dueAt);
  return Math.max(0, now - r.dueAt);
}

/**
 * AED 150/hr after a 30-min grace, capped per day at 1.5x the daily rate.
 * Each full overdue day is charged at 1.5x daily rate.
 */
export function overduePenalty(r: Rental, now: number) {
  const ms = overdueMs(r, now);
  if (ms <= SIM_CONFIG.overdueGraceMin * MIN) return 0;
  const dailyCap = r.dailyRate * SIM_CONFIG.overdueDailyMultiplier;
  const fullDays = Math.floor(ms / DAY);
  const remMs = ms - fullDays * DAY;
  const billableRem = fullDays > 0 ? remMs : remMs - SIM_CONFIG.overdueGraceMin * MIN;
  const hours = billableRem > 0 ? Math.ceil(billableRem / (60 * MIN)) : 0;
  return fullDays * dailyCap + Math.min(hours * SIM_CONFIG.overdueHourlyFine, dailyCap);
}

export function overdueFine(r: Rental, now: number): Fine | null {
  const amount = overduePenalty(r, now);
  if (amount <= 0) return null;
  return {
    id: `overdue_${r.id}`,
    rentalId: r.id,
    vehicleId: r.vehicleId,
    type: "overdue",
    amount,
    timestamp: r.dueAt + SIM_CONFIG.overdueGraceMin * MIN,
    status: r.returnedAt ? "deposit" : "unpaid",
    source: "Falcon Fleet contract terms",
    description: `Late return — AED ${SIM_CONFIG.overdueHourlyFine}/hr after grace, 1.5x daily per day`,
    live: !r.returnedAt,
  };
}

export function rentalCharges(r: Rental) {
  const base = r.dailyRate * r.bookedDays;
  const extras = r.extras.reduce((s, e) => s + e.perDay * r.bookedDays, 0);
  const subtotal = base + extras;
  const vat = subtotal * SIM_CONFIG.vatRate;
  return { base, extras, subtotal, vat, total: subtotal + vat };
}

export function amountPaid(r: Rental) {
  return r.payments.reduce((s, p) => s + p.amount, 0);
}

export interface RentalFinance {
  total: number;
  paid: number;
  rentalBalance: number;
  finesTotal: number;
  finesUnpaid: number;
  fineCount: number;
  balance: number;
  penalty: number;
}

export function rentalFinance(r: Rental, fines: Fine[], now: number): RentalFinance {
  const { total } = rentalCharges(r);
  const paid = amountPaid(r);
  const penalty = overduePenalty(r, now);
  let finesTotal = penalty;
  let finesUnpaid = penalty;
  let fineCount = penalty > 0 ? 1 : 0;
  for (const f of fines) {
    finesTotal += f.amount;
    fineCount++;
    if (f.status === "unpaid") finesUnpaid += f.amount;
  }
  const rentalBalance = Math.max(0, total - paid);
  return { total, paid, rentalBalance, finesTotal, finesUnpaid, fineCount, balance: rentalBalance + finesUnpaid, penalty };
}

export function daysElapsed(r: Rental, now: number) {
  const end = r.returnedAt ?? now;
  return Math.max(1, Math.ceil((end - r.startAt) / DAY));
}

export function rentalProgress(r: Rental, now: number) {
  const end = r.returnedAt ?? now;
  return Math.min(1, Math.max(0, (end - r.startAt) / (r.dueAt - r.startAt)));
}
