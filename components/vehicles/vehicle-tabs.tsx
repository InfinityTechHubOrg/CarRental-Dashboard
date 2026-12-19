"use client";

import { memo, useMemo, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { motion } from "framer-motion";
import { CalendarClock, ShieldCheck, Wrench } from "lucide-react";
import { useActiveRental, useFleet, useRentalFines, useVehicle } from "@/stores/fleet-store";
import { fmtCountdownDays, fmtDate, fmtDateTime, fmtDateYear, fmtWeekday, formatAED, formatNumber, gstDay } from "@/lib/formatters";
import { rentalCharges, rentalFinance, rentalProgress, daysElapsed } from "@/lib/simulation/rental-math";
import { BRANCH_AR, EMIRATES } from "@/lib/mock/constants";
import { Ar } from "@/components/ui/ar";
import { Avatar, EmptyState, ProgressBar } from "@/components/ui/primitives";
import { Flag } from "@/components/ui/flag";
import { FinesList } from "@/components/rentals/fines-list";
import { DocumentChecklist } from "@/components/rentals/documents";
import { AuditLog } from "./audit-log";
import { useVehicleTrips } from "./trip-timeline";
import { cn } from "@/lib/utils";
import type { Rental } from "@/types";

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "trips", label: "Trips" },
  { value: "fines", label: "Fines & Charges" },
  { value: "docs", label: "Documents & Registration" },
  { value: "maintenance", label: "Maintenance" },
  { value: "audit", label: "Audit log" },
];

function Row({ k, v, mono }: { k: string; v: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 text-[12.5px]">
      <dt className="text-muted">{k}</dt>
      <dd className={cn("text-end", mono && "num font-mono")}>{v}</dd>
    </div>
  );
}

function ExpiryChip({ at, now }: { at: number; now: number }) {
  const days = (at - now) / 86_400_000;
  const cls = days < 0 ? "text-crimson bg-crimson/10 border-crimson/25" : days < 30 ? "text-amber bg-amber/10 border-amber/25" : "text-teal bg-teal/10 border-teal/20";
  return <span className={cn("num rounded-md border px-2 py-0.5 font-mono text-[11px]", cls)}>{fmtCountdownDays(at - now)}</span>;
}

function useLatestRental(vehicleId: string): Rental | undefined {
  const active = useActiveRental(vehicleId);
  const rentals = useFleet((s) => s.rentals);
  return useMemo(() => active ?? Object.values(rentals).filter((r) => r.vehicleId === vehicleId).sort((a, b) => b.startAt - a.startAt)[0], [active, rentals, vehicleId]);
}

const Overview = memo(function Overview({ vehicleId }: { vehicleId: string }) {
  const v = useVehicle(vehicleId)!;
  const rental = useLatestRental(vehicleId);
  const customer = useFleet((s) => (rental ? s.customers[rental.customerId] : undefined));
  const fines = useRentalFines(rental?.id);
  const now = useFleet((s) => s.now);
  const f = rental ? rentalFinance(rental, fines, now) : null;
  const charges = rental ? rentalCharges(rental) : null;

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="rounded-xl border border-line/[0.07] bg-surface/40 p-5">
        <p className="eyebrow mb-3">{rental?.returnedAt ? "Last rental" : "Current rental"}</p>
        {rental && customer && f && charges ? (
          <>
            <div className="mb-4 flex items-center gap-3">
              <Avatar name={customer.name} className="h-10 w-10" />
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-[14px] font-semibold">
                  {customer.name} <Ar className="text-[12.5px] font-normal">{customer.nameAr}</Ar>
                </p>
                <div className="flex items-center gap-2 text-[11.5px] text-muted">
                  <Flag code={customer.countryCode} /> {customer.type === "resident" ? `Emirates ID ${customer.emiratesId}` : customer.licenceType === "GCC" ? customer.passportNo : `Passport ${customer.passportNo}`}
                </div>
              </div>
            </div>
            <div className="mb-1.5 flex justify-between text-[11.5px] text-muted">
              <span>{fmtDateTime(rental.startAt)}</span>
              <span className={now > rental.dueAt && !rental.returnedAt ? "text-crimson" : ""}>{fmtDateTime(rental.dueAt)}</span>
            </div>
            <ProgressBar value={rentalProgress(rental, now)} tone={now > rental.dueAt && !rental.returnedAt ? "crimson" : "gold"} />
            <dl className="mt-4 divide-y divide-line/[0.05]">
              <Row k="Contract" v={rental.contractNo} mono />
              <Row k="Days rented" v={`${daysElapsed(rental, now)} of ${rental.bookedDays}`} mono />
              <Row k="Daily rate" v={formatAED(rental.dailyRate)} mono />
              <Row k="Total incl. 5% VAT" v={formatAED(charges.total)} mono />
              <Row k="Amount paid" v={<span className="text-teal">{formatAED(f.paid)}</span>} mono />
              <Row k="Balance due" v={formatAED(f.balance)} mono />
              <Row k="Deposit" v={formatAED(rental.deposit)} mono />
              <Row k="Licence" v={`${customer.licenceType} · ${customer.licenceNo}`} mono />
              <Row k="Pickup → return" v={<>{rental.pickupBranch} <Ar>{BRANCH_AR[rental.pickupBranch]}</Ar> → {rental.returnBranch} <Ar>{BRANCH_AR[rental.returnBranch]}</Ar></>} />
            </dl>
          </>
        ) : (
          <EmptyState icon={CalendarClock} title="Not on rental" body="This vehicle is in the yard." />
        )}
      </div>
      <div className="rounded-xl border border-line/[0.07] bg-surface/40 p-5">
        <p className="eyebrow mb-3">Vehicle</p>
        <dl className="divide-y divide-line/[0.05]">
          <Row k="Make & model" v={`${v.make} ${v.model}`} />
          <Row k="Year" v={v.year} mono />
          <Row k="Category" v={v.category} />
          <Row k="Colour" v={<span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full ring-1 ring-line/20" style={{ background: v.colorHex }} />{v.color}</span>} />
          <Row k="VIN" v={v.vin} mono />
          <Row k="Odometer" v={`${formatNumber(v.mileage + v.telemetry.distanceToday)} km`} mono />
          <Row k={v.isEV ? "Charge" : "Fuel"} v={`${Math.round(v.fuelLevel * 100)}%`} mono />
          <Row k="Registered in" v={<>{EMIRATES[v.plate.emirate].en} <Ar>{EMIRATES[v.plate.emirate].ar}</Ar></>} />
          <Row k="Home branch" v={<>{v.homeBranch} <Ar>{BRANCH_AR[v.homeBranch]}</Ar></>} />
          <Row k="Daily rate" v={formatAED(v.dailyRate)} mono />
        </dl>
      </div>
    </div>
  );
});

const TripsTab = memo(function TripsTab({ vehicleId }: { vehicleId: string }) {
  const trips = useVehicleTrips(vehicleId);
  const days = useMemo(() => {
    const map = new Map<number, { t: number; count: number; km: number; max: number; idle: number }>();
    for (const t of trips) {
      const k = gstDay(t.startAt);
      const d = map.get(k) ?? { t: t.startAt, count: 0, km: 0, max: 0, idle: 0 };
      d.count++;
      d.km += t.distanceKm;
      d.max = Math.max(d.max, t.maxSpeed);
      d.idle += t.idleStops;
      map.set(k, d);
    }
    return [...map.values()].sort((a, b) => b.t - a.t);
  }, [trips]);
  const maxKm = Math.max(1, ...days.map((d) => d.km));
  return (
    <div className="overflow-x-auto rounded-xl border border-line/[0.07] bg-surface/40 scrollbar-thin">
      <table className="w-full min-w-[560px] text-[12.5px]">
        <thead>
          <tr className="border-b border-line/[0.07] text-[11px] uppercase tracking-[0.1em] text-muted">
            <th className="px-4 py-3 text-start font-medium">Day</th>
            <th className="px-4 py-3 text-start font-medium">Trips</th>
            <th className="px-4 py-3 text-start font-medium">Distance</th>
            <th className="px-4 py-3 text-start font-medium">Max speed</th>
            <th className="px-4 py-3 text-start font-medium">Idle stops</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d, i) => (
            <motion.tr key={d.t} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.04 }} className="border-b border-line/[0.04]">
              <td className="px-4 py-3">{fmtWeekday(d.t)}, {fmtDate(d.t)}</td>
              <td className="num px-4 py-3 font-mono">{d.count}</td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="num w-16 font-mono">{formatNumber(d.km, 1)} km</span>
                  <ProgressBar value={d.km / maxKm} className="max-w-[160px]" />
                </div>
              </td>
              <td className={cn("num px-4 py-3 font-mono", d.max > 130 && "text-crimson")}>{Math.round(d.max)} km/h</td>
              <td className="num px-4 py-3 font-mono">{d.idle}</td>
            </motion.tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});

const DocsTab = memo(function DocsTab({ vehicleId }: { vehicleId: string }) {
  const v = useVehicle(vehicleId)!;
  const now = useFleet((s) => Math.floor(s.now / 60_000) * 60_000);
  const rental = useLatestRental(vehicleId);
  const customer = useFleet((s) => (rental ? s.customers[rental.customerId] : undefined));
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="rounded-xl border border-line/[0.07] bg-surface/40 p-5">
        <p className="eyebrow mb-3">Registration & insurance</p>
        <ul className="space-y-3">
          <li className="flex items-center gap-3 rounded-lg bg-line/[0.03] p-3">
            <CalendarClock className="h-4 w-4 text-gold" />
            <div className="flex-1">
              <p className="text-[13px] font-medium">Mulkiya (vehicle registration)</p>
              <p className="text-[11.5px] text-muted">{EMIRATES[v.plate.emirate].en} · expires {fmtDateYear(v.mulkiyaExpiry)}</p>
            </div>
            <ExpiryChip at={v.mulkiyaExpiry} now={now} />
          </li>
          <li className="flex items-center gap-3 rounded-lg bg-line/[0.03] p-3">
            <ShieldCheck className="h-4 w-4 text-gold" />
            <div className="flex-1">
              <p className="text-[13px] font-medium">Comprehensive insurance</p>
              <p className="text-[11.5px] text-muted">{v.insurer} · expires {fmtDateYear(v.insuranceExpiry)}</p>
            </div>
            <ExpiryChip at={v.insuranceExpiry} now={now} />
          </li>
        </ul>
      </div>
      <div className="rounded-xl border border-line/[0.07] bg-surface/40 p-5">
        <p className="eyebrow mb-3">Rental documents</p>
        {rental && customer ? <DocumentChecklist docs={rental.documents} customer={customer} /> : <EmptyState icon={ShieldCheck} title="No rental documents" />}
      </div>
    </div>
  );
});

const MaintenanceTab = memo(function MaintenanceTab({ vehicleId }: { vehicleId: string }) {
  const v = useVehicle(vehicleId)!;
  const cls = { done: "text-teal bg-teal/10", scheduled: "text-gold bg-gold/10", overdue: "text-amber bg-amber/10" };
  return (
    <ol className="relative space-y-3 rounded-xl border border-line/[0.07] bg-surface/40 p-5 before:absolute before:inset-y-8 before:start-[33px] before:w-px before:bg-line/[0.08]">
      {v.maintenance.map((m) => (
        <li key={m.id} className="relative flex items-start gap-4">
          <span className={cn("relative z-10 flex h-7 w-7 items-center justify-center rounded-full ring-4 ring-background", cls[m.status])}>
            <Wrench className="h-3.5 w-3.5" />
          </span>
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[13px] font-medium">{m.title}</p>
              <span className={cn("rounded px-1.5 py-px text-[10px] font-medium uppercase tracking-wider", cls[m.status])}>{m.status === "overdue" ? "In workshop" : m.status}</span>
              <span className="num ms-auto font-mono text-[12px]">{formatAED(m.cost, false)}</span>
            </div>
            <p className="num text-[11.5px] text-muted">
              {fmtDateYear(m.date)} · {formatNumber(m.odometer)} km · {m.workshop}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
});

const FinesTab = memo(function FinesTab({ vehicleId }: { vehicleId: string }) {
  const rental = useLatestRental(vehicleId);
  if (!rental) return <EmptyState icon={ShieldCheck} title="No rentals yet" />;
  return (
    <div className="rounded-xl border border-line/[0.07] bg-surface/40 p-4">
      <p className="eyebrow mb-2 px-2.5">{rental.contractNo}</p>
      <FinesList rental={rental} />
    </div>
  );
});

export function VehicleTabs({ vehicleId }: { vehicleId: string }) {
  const [tab, setTab] = useState("overview");
  return (
    <Tabs.Root value={tab} onValueChange={setTab}>
      <Tabs.List className="relative mb-5 flex gap-1 overflow-x-auto border-b border-line/[0.07] scrollbar-thin" aria-label="Vehicle sections">
        {TABS.map((t) => (
          <Tabs.Trigger key={t.value} value={t.value} className={cn("relative whitespace-nowrap px-3.5 pb-3 pt-1 text-[13px] font-medium transition-colors", tab === t.value ? "text-foreground" : "text-muted hover:text-foreground")}>
            {t.label}
            {tab === t.value && <motion.span layoutId={`vtab-${vehicleId}`} className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-gold" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: "easeOut" }}>
        <Tabs.Content value="overview">{tab === "overview" && <Overview vehicleId={vehicleId} />}</Tabs.Content>
        <Tabs.Content value="trips">{tab === "trips" && <TripsTab vehicleId={vehicleId} />}</Tabs.Content>
        <Tabs.Content value="fines">{tab === "fines" && <FinesTab vehicleId={vehicleId} />}</Tabs.Content>
        <Tabs.Content value="docs">{tab === "docs" && <DocsTab vehicleId={vehicleId} />}</Tabs.Content>
        <Tabs.Content value="maintenance">{tab === "maintenance" && <MaintenanceTab vehicleId={vehicleId} />}</Tabs.Content>
        <Tabs.Content value="audit">
          {tab === "audit" && (
            <div className="rounded-xl border border-line/[0.07] bg-surface/40 px-5 py-2">
              <AuditLog vehicleId={vehicleId} showPlate={false} limit={30} />
            </div>
          )}
        </Tabs.Content>
      </motion.div>
    </Tabs.Root>
  );
}
