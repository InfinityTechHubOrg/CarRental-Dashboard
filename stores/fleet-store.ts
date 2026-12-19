"use client";

import { create } from "zustand";
import { toast } from "sonner";
import { BRAND, SIM_CONFIG } from "@/lib/config";
import { formatAED } from "@/lib/formatters";
import { BRANCH_AR, BRANCH_COORDS, PARKING_SPOTS, RADAR_LOCATIONS, SALIK_GATES, plateLabel } from "@/lib/mock/constants";
import { createSeed, speedingFine, type SeedState } from "@/lib/mock/seed";
import { chance, createRng, int, pick, range, weighted, type Rng } from "@/lib/random";
import { stepVehicle } from "@/lib/simulation/engine";
import { overdueFine, rentalCharges, amountPaid } from "@/lib/simulation/rental-math";
import type { ActivityEvent, AuditEntry, Fine, FineType, ImmobiliserCommand, LedgerEntry, Rental, Vehicle } from "@/types";

export type SimSpeed = 1 | 5 | 20;

interface FleetState extends SeedState {
  ready: boolean;
  loaded: boolean;
  now: number;
  anchor: number;
  speed: SimSpeed;
  paused: boolean;
  commands: ImmobiliserCommand[];
  lastFine: { id: string; rentalId: string; at: number } | null;
  fineCountdown: number;
  paymentCountdown: number;

  init: () => void;
  setLoaded: () => void;
  reset: () => void;
  tick: () => void;
  setSpeed: (s: SimSpeed) => void;
  togglePause: () => void;
  forceFine: () => void;
  forceOverdueIdle: () => void;
  immobilise: (vehicleId: string, reason: string, actor: string, issuedAt: number) => void;
  reEnable: (vehicleId: string, actor: string, note: string) => void;
  markReturned: (rentalId: string) => void;
  sendMessage: (vehicleId: string, text: string) => void;
}

let simRng: Rng = createRng(SIM_CONFIG.seed + 1);
let seq = 0;
const nid = (p: string) => `${p}_${Date.now().toString(36)}_${(seq++).toString(36)}`;

const MIN = 60_000;

const nextFineDelay = () => range(simRng, SIM_CONFIG.fineIntervalSec[0], SIM_CONFIG.fineIntervalSec[1]);
const nextPaymentDelay = () => range(simRng, SIM_CONFIG.paymentIntervalSec[0], SIM_CONFIG.paymentIntervalSec[1]);

const vName = (v: Vehicle) => `${v.make} ${v.model}`;
const plateText = (v: Vehicle) => plateLabel(v.plate);

function pushEvent(events: ActivityEvent[], e: Omit<ActivityEvent, "id">): ActivityEvent[] {
  return [{ ...e, id: nid("e") }, ...events].slice(0, 40);
}

function activeRentals(s: Pick<FleetState, "rentals" | "rentalIds">) {
  return s.rentalIds.map((id) => s.rentals[id]!).filter((r) => !r.returnedAt);
}

/** Random live fines and forced overdue scenarios never target VIP (Emirati / GCC) clients. */
function nonVipRentals(s: Pick<FleetState, "rentals" | "rentalIds" | "customers">) {
  return activeRentals(s).filter((r) => !s.customers[r.customerId]?.vip);
}

function buildFine(s: FleetState, rental: Rental, forcedType?: FineType): { fine: Fine; ledger?: LedgerEntry } {
  const type: FineType = forcedType ?? weighted(simRng, [["salik", 5], ["speeding", 3], ["parking", 2]] as const);
  const base = { id: nid("f"), rentalId: rental.id, vehicleId: rental.vehicleId, timestamp: s.now, live: true };
  let fine: Fine;
  if (type === "speeding") {
    const sp = speedingFine(simRng);
    fine = { ...base, type, amount: sp.amount, status: "unpaid", source: "Dubai Police / RTA radar", description: `${sp.over} km/h over limit — ${pick(simRng, RADAR_LOCATIONS)}`, blackPoints: sp.points || undefined };
  } else if (type === "parking") {
    const wrong = chance(simRng, 0.25);
    fine = { ...base, type, amount: wrong ? 500 : 150, status: "unpaid", source: "Dubai Municipality / Mawaqif", description: `${wrong ? "Wrong parking" : "Parking without payment"} — ${pick(simRng, PARKING_SPOTS)}` };
  } else {
    const gates = int(simRng, 1, 3);
    fine = { ...base, type: "salik", amount: gates * SIM_CONFIG.salikPerGate, status: chance(simRng, 0.6) ? "deposit" : "unpaid", source: "Salik (RTA)", description: `${gates} Salik gate${gates > 1 ? "s" : ""} — ${pick(simRng, SALIK_GATES)}${gates > 1 ? " and more" : ""}` };
  }
  if (fine.type !== "salik" && chance(simRng, 0.25)) fine.status = "deposit";
  const ledger = fine.status === "deposit" ? { id: nid("l"), t: s.now, amount: fine.amount, kind: "fine" as const, vehicleId: rental.vehicleId } : undefined;
  return { fine, ledger };
}

const fineLabel: Record<FineType, string> = {
  salik: "Salik toll",
  speeding: "Speeding fine",
  parking: "Parking fine",
  overdue: "Overdue penalty",
  fuel: "Fuel shortfall",
  phone: "Phone while driving",
  cleaning: "Cleaning fee",
};

function announceFine(s: FleetState, fine: Fine) {
  const v = s.vehicles[fine.vehicleId]!;
  const show = fine.type === "speeding" ? toast.warning : toast;
  show(`${fineLabel[fine.type]} · ${formatAED(fine.amount)}`, {
    description: `${vName(v)} · ${plateText(v)} — ${fine.description}`,
  });
}

export const useFleet = create<FleetState>()((set, get) => ({
  ready: false,
  loaded: false,
  now: 0,
  anchor: 0,
  speed: 1,
  paused: false,
  vehicles: {},
  vehicleIds: [],
  customers: {},
  rentals: {},
  rentalIds: [],
  fines: [],
  ledger: [],
  events: [],
  audit: [],
  commands: [],
  lastFine: null,
  fineCountdown: 12,
  paymentCountdown: 30,

  init: () => {
    if (get().ready) return;
    const now = Date.now();
    simRng = createRng(SIM_CONFIG.seed + 1);
    set({ ...createSeed(now), now, anchor: now, ready: true, fineCountdown: 12, paymentCountdown: 30 });
  },

  setLoaded: () => set({ loaded: true }),

  reset: () => {
    const now = Date.now();
    simRng = createRng(SIM_CONFIG.seed + 1);
    set({ ...createSeed(now), now, anchor: now, speed: 1, paused: false, commands: [], lastFine: null, fineCountdown: 12, paymentCountdown: 30 });
    toast("Demo reset", { description: "Fleet, rentals and fines restored to the seeded state." });
  },

  setSpeed: (speed) => set({ speed }),
  togglePause: () => set((s) => ({ paused: !s.paused })),

  tick: () => {
    const s = get();
    if (!s.ready || s.paused) return;
    const realDt = SIM_CONFIG.tickMs / 1000;
    const dtSec = realDt * s.speed;
    const now = s.now + dtSec * 1000;

    const vehicles = { ...s.vehicles };
    const rentalByVehicle: Record<string, Rental> = {};
    for (const r of activeRentals(s)) rentalByVehicle[r.vehicleId] = r;

    let fines = s.fines;
    let ledger = s.ledger;
    let events = s.events;
    const sideEffects: (() => void)[] = [];

    for (const id of s.vehicleIds) {
      const res = stepVehicle(s.vehicles[id]!, dtSec, now, simRng);
      vehicles[id] = res.vehicle;
      const rental = rentalByVehicle[id];
      if (res.salikGate && rental) {
        const fine: Fine = {
          id: nid("f"), rentalId: rental.id, vehicleId: id, type: "salik", amount: SIM_CONFIG.salikPerGate, timestamp: now,
          status: "deposit", source: "Salik (RTA)", description: `Salik gate — ${res.salikGate}`, live: true,
        };
        fines = [fine, ...fines];
        ledger = [...ledger, { id: nid("l"), t: now, amount: fine.amount, kind: "fine", vehicleId: id }];
        events = pushEvent(events, { t: now, kind: "fine", title: "Salik gate crossed", detail: `${vName(res.vehicle)} · ${res.salikGate}`, amount: fine.amount, vehicleId: id });
      }
      if (res.borderAlert) {
        events = pushEvent(events, { t: now, kind: "alert", title: "Geofence alert — UAE border", detail: `${vName(res.vehicle)} approaching Hatta border crossing`, vehicleId: id });
        const v = res.vehicle;
        sideEffects.push(() => toast.error("Geofence alert", { description: `${vName(v)} · ${plateText(v)} is approaching the UAE–Oman border.` }));
      }
    }

    let fineCountdown = s.fineCountdown - realDt;
    let paymentCountdown = s.paymentCountdown - realDt;
    let lastFine = s.lastFine;
    let rentals = s.rentals;

    const draft: FleetState = { ...s, now, vehicles, fines, ledger, events };

    if (fineCountdown <= 0) {
      fineCountdown = nextFineDelay();
      const pool = nonVipRentals(s);
      if (pool.length) {
        const rental = pick(simRng, pool);
        const { fine, ledger: le } = buildFine(draft, rental);
        fines = [fine, ...fines];
        if (le) ledger = [...ledger, le];
        lastFine = { id: fine.id, rentalId: rental.id, at: Date.now() };
        events = pushEvent(events, { t: now, kind: "fine", title: `${fineLabel[fine.type]} issued`, detail: `${vName(vehicles[rental.vehicleId]!)} · ${fine.description}`, amount: fine.amount, vehicleId: rental.vehicleId });
        sideEffects.push(() => announceFine(draft, fine));
      }
    }

    if (paymentCountdown <= 0) {
      paymentCountdown = nextPaymentDelay();
      const owing = activeRentals(s).filter((r) => rentalCharges(r).total - amountPaid(r) > 1);
      if (owing.length) {
        const r = pick(simRng, owing);
        const due = rentalCharges(r).total - amountPaid(r);
        const amount = Math.round(Math.min(due, Math.max(150, due * range(simRng, 0.3, 1))) * 100) / 100;
        const method = r.paymentMethod;
        rentals = { ...rentals, [r.id]: { ...r, payments: [...r.payments, { id: nid("p"), amount, method, timestamp: now, note: amount >= due - 1 ? "Balance settled" : "Part payment" }] } };
        ledger = [...ledger, { id: nid("l"), t: now, amount, kind: "rental", vehicleId: r.vehicleId }];
        const c = s.customers[r.customerId]!;
        events = pushEvent(events, { t: now, kind: "payment", title: "Payment received", detail: `${c.name} · ${method}`, amount, vehicleId: r.vehicleId });
        sideEffects.push(() => toast.success(`Payment received · ${formatAED(amount)}`, { description: `${c.name} via ${method} — ${r.contractNo}` }));
      }
    }

    set({ now, vehicles, fines, ledger, events, rentals, fineCountdown, paymentCountdown, lastFine });
    sideEffects.forEach((fn) => fn());
  },

  forceFine: () => {
    const s = get();
    const pool = nonVipRentals(s);
    if (!pool.length) return;
    const rental = pick(simRng, pool);
    const { fine, ledger: le } = buildFine(s, rental, weighted(simRng, [["speeding", 2], ["parking", 1], ["salik", 1]] as const));
    set({
      fines: [fine, ...s.fines],
      ledger: le ? [...s.ledger, le] : s.ledger,
      lastFine: { id: fine.id, rentalId: rental.id, at: Date.now() },
      events: pushEvent(s.events, { t: s.now, kind: "fine", title: `${fineLabel[fine.type]} issued`, detail: `${vName(s.vehicles[rental.vehicleId]!)} · ${fine.description}`, amount: fine.amount, vehicleId: rental.vehicleId }),
    });
    announceFine(get(), fine);
  },

  forceOverdueIdle: () => {
    const s = get();
    const candidates = nonVipRentals(s).filter((r) => {
      const v = s.vehicles[r.vehicleId]!;
      return r.dueAt > s.now && !v.telemetry.parked && !v.telemetry.immobilised;
    });
    if (!candidates.length) {
      toast("No eligible vehicles", { description: "Every rented vehicle is already overdue or parked." });
      return;
    }
    const r = pick(simRng, candidates);
    const v = s.vehicles[r.vehicleId]!;
    const overdue = int(simRng, 18, 75) * MIN;
    set({
      rentals: { ...s.rentals, [r.id]: { ...r, dueAt: s.now - overdue } },
      vehicles: {
        ...s.vehicles,
        [v.id]: { ...v, telemetry: { ...v.telemetry, parked: true, speed: 0, ignition: false, stopUntil: 0, idleSeconds: SIM_CONFIG.idleThresholdSec + 4 } },
      },
      events: pushEvent(s.events, { t: s.now, kind: "alert", title: "Overdue & idle", detail: `${vName(v)} · ${plateText(v)} stationary past return time`, vehicleId: v.id }),
    });
    toast.warning("Vehicle overdue & idle", { description: `${vName(v)} · ${plateText(v)} — ${v.telemetry.locationLabel}` });
  },

  immobilise: (vehicleId, reason, actor, issuedAt) => {
    const s = get();
    const v = s.vehicles[vehicleId]!;
    const rental = activeRentals(s).find((r) => r.vehicleId === vehicleId);
    const cmd: ImmobiliserCommand = { id: nid("cmd"), vehicleId, type: "immobilise", issuedAt, ackAt: s.now, stage: "engaged", actor, reason };
    const entry: AuditEntry = { id: nid("a"), t: s.now, actor, role: BRAND.managerRole, action: "immobilise", vehicleId, rentalId: rental?.id, reason, commandId: cmd.id };
    set({
      vehicles: { ...s.vehicles, [vehicleId]: { ...v, status: "immobilised", telemetry: { ...v.telemetry, immobilised: true, ignition: false, speed: 0 } } },
      commands: [cmd, ...s.commands],
      audit: [entry, ...s.audit],
      events: pushEvent(s.events, { t: s.now, kind: "immobilise", title: "Vehicle immobilised", detail: `${vName(v)} · ${plateText(v)} — ${reason}`, vehicleId }),
    });
    toast.success("Immobiliser engaged", { description: `${vName(v)} · ${plateText(v)} cannot be restarted until re-enabled.` });
  },

  reEnable: (vehicleId, actor, note) => {
    const s = get();
    const v = s.vehicles[vehicleId]!;
    const rental = activeRentals(s).find((r) => r.vehicleId === vehicleId);
    const cmd: ImmobiliserCommand = { id: nid("cmd"), vehicleId, type: "re-enable", issuedAt: s.now, ackAt: s.now, stage: "released", actor, reason: note };
    const entry: AuditEntry = { id: nid("a"), t: s.now, actor, role: BRAND.managerRole, action: "re-enable", vehicleId, rentalId: rental?.id, reason: note, commandId: cmd.id };
    set({
      vehicles: { ...s.vehicles, [vehicleId]: { ...v, status: rental ? "rented" : "available", telemetry: { ...v.telemetry, immobilised: false } } },
      commands: [cmd, ...s.commands],
      audit: [entry, ...s.audit],
      events: pushEvent(s.events, { t: s.now, kind: "re-enable", title: "Vehicle re-enabled", detail: `${vName(v)} · ${plateText(v)} — ${note}`, vehicleId }),
    });
    toast.success("Vehicle re-enabled", { description: `${vName(v)} · ${plateText(v)} can be started again.` });
  },

  markReturned: (rentalId) => {
    const s = get();
    const r = s.rentals[rentalId];
    if (!r || r.returnedAt) return;
    const v = s.vehicles[r.vehicleId]!;
    const returned: Rental = { ...r, returnedAt: s.now };
    const penalty = overdueFine(returned, s.now);
    const due = Math.max(0, rentalCharges(r).total - amountPaid(r));
    const payments = due > 0 ? [...r.payments, { id: nid("p"), amount: due, method: r.paymentMethod, timestamp: s.now, note: "Settled at return" }] : r.payments;
    let fines = s.fines.map((f) => (f.rentalId === rentalId && f.status === "unpaid" ? { ...f, status: "deposit" as const, live: false } : f));
    const ledger: LedgerEntry[] = [...s.ledger];
    if (due > 0) ledger.push({ id: nid("l"), t: s.now, amount: due, kind: "rental", vehicleId: v.id });
    if (penalty) {
      fines = [{ ...penalty, id: nid("f"), status: "deposit", live: false }, ...fines];
      ledger.push({ id: nid("l"), t: s.now, amount: penalty.amount, kind: "fine", vehicleId: v.id });
    }
    const [lat, lng] = BRANCH_COORDS[r.returnBranch];
    const c = s.customers[r.customerId]!;
    set({
      rentals: { ...s.rentals, [rentalId]: { ...returned, payments } },
      fines,
      ledger,
      vehicles: {
        ...s.vehicles,
        [v.id]: { ...v, status: "available", telemetry: { ...v.telemetry, immobilised: false, parked: true, speed: 0, ignition: false, lat, lng, locationLabel: `${r.returnBranch} branch`, locationLabelAr: `فرع ${BRANCH_AR[r.returnBranch]}` } },
      },
      audit: [{ id: nid("a"), t: s.now, actor: BRAND.managerName, role: BRAND.managerRole, action: "returned", vehicleId: v.id, rentalId, reason: `Returned to ${r.returnBranch}` }, ...s.audit],
      events: pushEvent(s.events, { t: s.now, kind: "return", title: `${vName(v)} returned`, detail: `${c.name} · ${r.returnBranch}`, vehicleId: v.id }),
    });
    toast.success("Rental closed", { description: `${r.contractNo} · ${vName(v)} returned to ${r.returnBranch}.` });
  },

  sendMessage: (vehicleId, text) => {
    const s = get();
    const v = s.vehicles[vehicleId]!;
    const rental = activeRentals(s).find((r) => r.vehicleId === vehicleId);
    const c = rental ? s.customers[rental.customerId] : undefined;
    set({
      audit: [{ id: nid("a"), t: s.now, actor: BRAND.managerName, role: BRAND.managerRole, action: "message", vehicleId, rentalId: rental?.id, reason: text }, ...s.audit],
      events: pushEvent(s.events, { t: s.now, kind: "message", title: "Message sent to customer", detail: `${c?.name ?? "Customer"} · ${text.slice(0, 60)}`, vehicleId }),
    });
    toast.success("Message sent", { description: `SMS + WhatsApp to ${c?.phone ?? "customer"} (simulated)` });
  },
}));

/* ---------- Selectors & derived helpers ---------- */

export const useNow = () => useFleet((s) => s.now);
export const useReady = () => useFleet((s) => s.ready && s.loaded);
export const useVehicle = (id: string) => useFleet((s) => s.vehicles[id]);

let rbvCache: { rentals: Record<string, Rental> | null; map: Record<string, Rental> } = { rentals: null, map: {} };
export function selectRentalByVehicle(s: Pick<FleetState, "rentals" | "rentalIds">) {
  if (rbvCache.rentals === s.rentals) return rbvCache.map;
  const map: Record<string, Rental> = {};
  for (const id of s.rentalIds) {
    const r = s.rentals[id]!;
    if (!r.returnedAt) map[r.vehicleId] = r;
  }
  rbvCache = { rentals: s.rentals, map };
  return map;
}
export const useActiveRental = (vehicleId: string) => useFleet((s) => selectRentalByVehicle(s)[vehicleId]);

let fbrCache: { fines: Fine[] | null; map: Record<string, Fine[]> } = { fines: null, map: {} };
export function selectFinesByRental(s: Pick<FleetState, "fines">) {
  if (fbrCache.fines === s.fines) return fbrCache.map;
  const map: Record<string, Fine[]> = {};
  for (const f of s.fines) (map[f.rentalId] ??= []).push(f);
  fbrCache = { fines: s.fines, map };
  return map;
}
const EMPTY: Fine[] = [];
export const useRentalFines = (rentalId: string | undefined) =>
  useFleet((s) => (rentalId ? selectFinesByRental(s)[rentalId] ?? EMPTY : EMPTY));
