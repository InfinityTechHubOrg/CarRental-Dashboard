import { SIM_CONFIG } from "@/lib/config";
import { gstDayStart, gstWeekday } from "@/lib/formatters";
import { chance, createRng, digits, hashString, int, pick, range, weighted, type Rng } from "@/lib/random";
import { rentalCharges } from "@/lib/simulation/rental-math";
import { cruiseFor, cruiseSpeed, headingAt, pointAt, waypointIndexAt } from "@/lib/simulation/routeFollower";
import type {
  ActivityEvent,
  AuditEntry,
  Branch,
  Customer,
  DocKind,
  DocStatus,
  DocumentItem,
  Fine,
  FineStatus,
  FineType,
  LedgerEntry,
  MaintenanceItem,
  PaymentMethod,
  Plate,
  Rental,
  RentalExtra,
  Telemetry,
  Vehicle,
  VehicleStatus,
} from "@/types";
import {
  BRANCH_AR,
  BRANCH_COORDS,
  BRANCH_ROUTE,
  CARD_METHODS,
  CATALOG,
  COLORS,
  EMIRATI_FAMILY,
  EMIRATI_FIRST,
  EXTRAS,
  FILLER_COLORS,
  GROUP_WEIGHTS,
  INSURERS,
  LICENCE_LABEL,
  MOBILE_PREFIXES,
  PLATE_CODES,
  PLATE_SKEW,
  POOLS,
  RADAR_LOCATIONS,
  RESIDENCE_VISAS,
  SALIK_GATES,
  SPEED_TIERS,
  TOURIST_VISAS,
  WORKSHOPS,
  plateLabel,
  type ColorName,
  type ModelKey,
} from "./constants";
import { ROUTES } from "./routes";
import { clock, DAY, HOUR, MIN, spanMs, type Span } from "./time";

export interface SeedState {
  vehicles: Record<string, Vehicle>;
  vehicleIds: string[];
  customers: Record<string, Customer>;
  rentals: Record<string, Rental>;
  rentalIds: string[];
  fines: Fine[];
  ledger: LedgerEntry[];
  events: ActivityEvent[];
  audit: AuditEntry[];
}

const [CDW, CHILD_SEAT, EXTRA_DRIVER, GPS] = EXTRAS as [RentalExtra, RentalExtra, RentalExtra, RentalExtra];

const money = (n: number) => Math.round(n * 100) / 100;
const quarter = (rng: Rng, min: number, max: number) => Math.round(range(rng, min, max) * 4) / 4;
const notRound = (n: number) => (n % 10 === 0 ? n + 7 : n);

/* ---------------- Vehicles ---------------- */

const WMI: Record<string, string> = {
  Toyota: "JTM", Nissan: "JN1", Mitsubishi: "JMB", Kia: "KNA", Hyundai: "KMH",
  Mercedes: "W1N", BMW: "WBA", "Range Rover": "SAL", Porsche: "WP1", Ford: "1FA", Tesla: "LRW",
};
const VIN_CHARS = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789";

function makeVin(rng: Rng, make: string) {
  let s = WMI[make] ?? "XXX";
  while (s.length < 17) s += VIN_CHARS[Math.floor(rng() * VIN_CHARS.length)];
  return s;
}

function randomPlate(rng: Rng): Plate {
  const emirate = weighted(rng, PLATE_SKEW);
  const len = emirate === "DXB" ? int(rng, 4, 5) : 5;
  return { emirate, code: pick(rng, PLATE_CODES[emirate]), number: String(int(rng, 10 ** (len - 1) + 1, 10 ** len - 1)) };
}

function maintenanceFor(rng: Rng, now: number, mileage: number, status: VehicleStatus): MaintenanceItem[] {
  const items: MaintenanceItem[] = [];
  const titles = ["Minor service — oil & filters", "Tyre rotation & alignment", "AC system service", "Brake pads replacement", "Major service — 60,000 km"];
  let t = now - int(rng, 150, 220) * DAY - int(rng, 1, 600) * MIN;
  let odo = Math.max(1200, mileage - int(rng, 9000, 16000));
  for (let i = 0; i < 3; i++) {
    items.push({
      id: `m${i}`,
      title: titles[(i + int(rng, 0, 4)) % titles.length]!,
      date: t,
      odometer: notRound(odo),
      cost: quarter(rng, 285, 2380),
      status: "done",
      workshop: pick(rng, WORKSHOPS),
    });
    t += int(rng, 40, 70) * DAY;
    odo += int(rng, 3100, 5900);
  }
  items.push({
    id: "m3",
    title: status === "maintenance" ? "Diagnostics — warning light" : "Scheduled service — 10,000 km interval",
    date: status === "maintenance" ? now - int(rng, 1, 3) * DAY : now + int(rng, 5, 45) * DAY,
    odometer: notRound(mileage + (status === "maintenance" ? 0 : int(rng, 1800, 3400))),
    cost: quarter(rng, 455, 1790),
    status: status === "maintenance" ? "overdue" : "scheduled",
    workshop: pick(rng, WORKSHOPS),
  });
  return items.reverse();
}

interface RouteOpts {
  seg?: number;
  frac?: number;
  dir?: 1 | -1;
  speed?: number;
  parked?: boolean;
  immobilised?: boolean;
  idleSec?: number;
  /** keep moving at the given speed (no random brief stop) */
  steady?: boolean;
  maxSpeedToday?: number;
}

/** distanceAlong of every vehicle already placed, per route — keeps the fleet spread out. */
const placed = new Map<string, number[]>();

function onRoute(rng: Rng, now: number, routeId: string, o: RouteOpts = {}): Telemetry {
  const route = ROUTES[routeId]!;
  let distanceAlong =
    o.seg !== undefined
      ? route.wpDist[o.seg]! + ((route.wpDist[o.seg + 1] ?? route.length) - route.wpDist[o.seg]!) * (o.frac ?? 0.4)
      : range(rng, 0.08, 0.92) * route.length;
  const taken = placed.get(routeId) ?? [];
  if (o.seg === undefined) {
    const gap = Math.min(1500, route.length / 8);
    const lo = route.length * 0.05;
    for (let k = 0; k < 8 && taken.some((d) => Math.abs(d - distanceAlong) < gap); k++) {
      distanceAlong = lo + ((distanceAlong - lo + gap) % (route.length * 0.9));
    }
  }
  placed.set(routeId, [...taken, distanceAlong]);
  const direction: 1 | -1 = o.dir ?? (chance(rng, 0.5) ? 1 : -1);
  const pos = pointAt(route, distanceAlong);
  const segment = waypointIndexAt(route, distanceAlong);
  const wp = route.points[segment]!;
  const moving = !o.parked && !o.immobilised;
  const cruise = o.speed !== undefined ? cruiseFor(wp.limit, o.speed) : 0.15 + ((hashString(`${routeId}:${Math.round(distanceAlong)}`) % 1000) / 1000) * 0.75;
  const speed = moving ? o.speed ?? cruiseSpeed(wp.limit, cruise) * range(rng, 0.9, 1) : 0;
  const stoppedBriefly = moving && !o.steady && chance(rng, 0.15);
  const avg = range(rng, 42, 78);
  return {
    lat: pos.lat,
    lng: pos.lng,
    speed: stoppedBriefly ? 0 : speed,
    heading: headingAt(route, distanceAlong, direction),
    ignition: moving && !stoppedBriefly,
    idleSeconds: o.idleSec ?? (stoppedBriefly ? int(rng, 20, 150) : 0),
    lastUpdate: now,
    routeId,
    distanceAlong,
    direction,
    segment,
    cruise,
    stopUntil: stoppedBriefly ? now + int(rng, 60, 200) * 1000 : 0,
    parked: !!o.parked,
    immobilised: !!o.immobilised,
    locationLabel: wp.road,
    locationLabelAr: wp.roadAr,
    distanceToday: o.immobilised ? 0 : range(rng, 18.3, 187.9),
    maxSpeedToday: o.maxSpeedToday ?? (o.immobilised ? 0 : range(rng, 82.4, 131.7)),
    idleToday: o.immobilised ? 0 : int(rng, 611, 5387),
    salikToday: o.immobilised ? 0 : int(rng, 0, 5),
    geofenceAlerts: 0,
    speedSamples: 120,
    speedSum: 120 * avg,
  };
}

function atBranch(rng: Rng, branch: Branch, now: number): Telemetry {
  const [lat, lng] = BRANCH_COORDS[branch];
  const bay = int(rng, 3, 38);
  return {
    lat, lng, speed: 0, heading: 0, ignition: false, idleSeconds: int(rng, 1500, 30000), lastUpdate: now,
    routeId: BRANCH_ROUTE[branch], distanceAlong: 0, direction: 1, segment: 0, cruise: 0.5, stopUntil: 0, parked: true, immobilised: false,
    locationLabel: `${branch} branch — bay ${bay}`, locationLabelAr: `فرع ${BRANCH_AR[branch]} — موقف ${bay}`,
    distanceToday: 0, maxSpeedToday: 0, idleToday: 0, salikToday: 0, geofenceAlerts: 0, speedSamples: 0, speedSum: 0,
  };
}

interface VehicleSpec {
  id: string;
  key: ModelKey;
  plate?: Plate;
  color?: ColorName;
  branch: Branch;
  status: VehicleStatus;
  telemetry: Telemetry;
  fuel?: number;
  mulkiyaDays?: number;
  insuranceDays?: number;
}

function makeVehicle(rng: Rng, now: number, s: VehicleSpec): Vehicle {
  const m = CATALOG[s.key];
  const mileage = notRound(int(rng, 8000, 68000));
  const color = s.color ?? pick(rng, FILLER_COLORS);
  return {
    id: s.id,
    make: m.make,
    model: m.model,
    year: "year" in m ? m.year : int(rng, 2023, 2026),
    color,
    colorHex: COLORS[color],
    vin: makeVin(rng, m.make),
    mileage,
    fuelLevel: s.fuel ?? range(rng, 0.42, 0.97),
    isEV: "isEV" in m ? m.isEV : false,
    category: m.category,
    plate: s.plate ?? randomPlate(rng),
    dailyRate: m.rate,
    status: s.status,
    homeBranch: s.branch,
    mulkiyaExpiry: now + (s.mulkiyaDays ?? int(rng, 20, 320)) * DAY + int(rng, 0, 1400) * MIN,
    insuranceExpiry: now + (s.insuranceDays ?? int(rng, 20, 320)) * DAY + int(rng, 0, 1400) * MIN,
    insurer: pick(rng, INSURERS),
    maintenance: maintenanceFor(rng, now, mileage, s.status),
    telemetry: s.telemetry,
  };
}

/* ---------------- People ---------------- */

type PersonKind = "emirati" | "gcc" | "resident" | "tourist";

interface PersonSpec {
  en: string;
  ar: string;
  native?: string;
  nationality: string;
  cc: string;
  kind: PersonKind;
}

function fromPool(name: string): PersonSpec {
  for (const list of Object.values(POOLS)) {
    const p = list.find((x) => x.en === name);
    if (p) return { en: p.en, ar: p.ar, native: p.native, nationality: p.nationality, cc: p.cc, kind: p.tourist ? "tourist" : "resident" };
  }
  throw new Error(`Unknown pool person ${name}`);
}

function poolPerson(rng: Rng, used: Set<string>): PersonSpec {
  for (let tries = 0; tries < 40; tries++) {
    const g = weighted(rng, GROUP_WEIGHTS);
    let p: PersonSpec;
    if (g === "emirati") {
      const f = pick(rng, EMIRATI_FIRST);
      const l = pick(rng, EMIRATI_FAMILY);
      p = { en: `${f.en} ${l.en}`, ar: `${f.ar} ${l.ar}`, nationality: "Emirati", cc: "AE", kind: "emirati" };
    } else {
      p = fromPool(pick(rng, POOLS[g]).en);
    }
    if (!used.has(p.en)) {
      used.add(p.en);
      return p;
    }
  }
  return { en: "Saeed Al Kaabi", ar: "سعيد الكعبي", nationality: "Emirati", cc: "AE", kind: "emirati" };
}

const PASSPORT_L = "ABCDEFGHJKLMNPRSTUVWXYZ";
const passportNo = (rng: Rng) => `${pick(rng, PASSPORT_L.split(""))}${pick(rng, PASSPORT_L.split(""))}${digits(rng, 7)}`;
const emiratesId = (rng: Rng) => `784-${int(rng, 1968, 2002)}-${digits(rng, 7)}-${digits(rng, 1)}`;
const uaeLicence = (rng: Rng) => `${int(rng, 1000000, 9999999)} (${pick(rng, ["Dubai", "Abu Dhabi", "Sharjah"])})`;

function makeCustomer(rng: Rng, id: string, p: PersonSpec, extra: Partial<Customer> = {}): Customer {
  const ascii = p.en.toLowerCase().replace(/[^a-z\s]/g, "").split(/\s+/);
  const base = {
    id,
    name: p.en,
    nameAr: p.ar,
    nameNative: p.native,
    nationality: p.nationality,
    countryCode: p.cc,
    phone: `+971 ${pick(rng, MOBILE_PREFIXES)} ${digits(rng, 3)} ${digits(rng, 4)}`,
    email: `${ascii[0]}.${ascii[ascii.length - 1]}@${pick(rng, ["gmail.com", "outlook.com", "icloud.com", "yahoo.com"])}`,
  };
  let c: Customer;
  switch (p.kind) {
    case "emirati":
      c = { ...base, vip: true, type: "resident", emiratesId: emiratesId(rng), licenceType: "UAE", licenceNo: uaeLicence(rng) };
      break;
    case "gcc":
      c = { ...base, vip: true, type: "tourist", passportNo: `${p.cc} ID ${digits(rng, 10)}`, visaType: "GCC national — no visa required", licenceType: "GCC", licenceNo: `${p.cc}-${digits(rng, 10)}` };
      break;
    case "resident":
      c = { ...base, type: "resident", emiratesId: emiratesId(rng), visaType: pick(rng, RESIDENCE_VISAS), licenceType: "UAE", licenceNo: uaeLicence(rng) };
      break;
    default:
      c = { ...base, type: "tourist", passportNo: passportNo(rng), visaType: pick(rng, TOURIST_VISAS), licenceType: "IDP", licenceNo: `IDP-${p.cc}-${digits(rng, 6)}` };
  }
  return { ...c, ...extra };
}

/* ---------------- Rentals ---------------- */

function makeDocuments(rng: Rng, c: Customer, method: PaymentMethod, startAt: number, overrides: Partial<Record<DocKind, DocStatus>>, randomPending: boolean): DocumentItem[] {
  const status = (k: DocKind): DocStatus => overrides[k] ?? (randomPending && (k === "card" || k === "agreement") && chance(rng, 0.1) ? "pending" : "verified");
  const identity: DocumentItem =
    c.licenceType === "GCC"
      ? { id: "d1", kind: "identity", label: "GCC National ID", reference: c.passportNo!, status: status("identity"), updatedAt: startAt }
      : c.type === "resident"
        ? { id: "d1", kind: "identity", label: "Emirates ID", reference: c.visaType ? `${c.emiratesId} · ${c.visaType}` : c.emiratesId!, status: status("identity"), updatedAt: startAt }
        : { id: "d1", kind: "identity", label: "Passport + Visa", reference: `${c.passportNo} · ${c.visaType}`, status: status("identity"), updatedAt: startAt };
  const card: DocumentItem =
    method === "Cash"
      ? { id: "d3", kind: "card", label: "Cash payment receipt", reference: `CR-${digits(rng, 6)}`, status: status("card"), updatedAt: startAt }
      : { id: "d3", kind: "card", label: method === "Apple Pay" ? "Apple Pay authorisation" : `${method} card authorisation`, reference: `•••• ${digits(rng, 4)} · AUTH ${digits(rng, 6)}`, status: status("card"), updatedAt: startAt };
  return [
    identity,
    { id: "d2", kind: "licence", label: LICENCE_LABEL[c.licenceType], reference: c.licenceNo, status: status("licence"), updatedAt: startAt },
    card,
    { id: "d4", kind: "agreement", label: "Signed rental agreement", reference: "", status: status("agreement"), updatedAt: startAt },
    { id: "d5", kind: "deposit", label: "Security deposit receipt", reference: `DEP-${digits(rng, 6)}`, status: "verified", updatedAt: startAt },
  ];
}

interface RentalSpec {
  id: string;
  vehicle: Vehicle;
  customer: Customer;
  days: number;
  startAt?: number;
  dueAt?: number;
  returnedAt?: number;
  extras?: RentalExtra[];
  method: PaymentMethod;
  pickup?: Branch;
  returnBranch?: Branch;
  /** "full", an advance fraction, or explicit payments */
  pay?: "full" | number | { amount: number; method: PaymentMethod; at: number; note: string }[];
  docs?: Partial<Record<DocKind, DocStatus>>;
}

function makeRental(rng: Rng, s: RentalSpec): Rental {
  const startAt = s.startAt ?? s.dueAt! - s.days * DAY;
  const dueAt = s.dueAt ?? startAt + s.days * DAY;
  const r: Rental = {
    id: s.id,
    contractNo: "",
    vehicleId: s.vehicle.id,
    customerId: s.customer.id,
    startAt,
    dueAt,
    returnedAt: s.returnedAt,
    dailyRate: s.vehicle.dailyRate,
    bookedDays: s.days,
    deposit: CATALOG[keyOf(s.vehicle)].deposit,
    paymentMethod: s.method,
    pickupBranch: s.pickup ?? s.vehicle.homeBranch,
    returnBranch: s.returnBranch ?? s.vehicle.homeBranch,
    payments: [],
    documents: makeDocuments(rng, s.customer, s.method, startAt, s.docs ?? {}, !s.customer.vip),
    extras: s.extras ?? [],
  };
  const total = money(rentalCharges(r).total);
  const pay = s.pay ?? "full";
  const at = startAt + int(rng, 6, 14) * MIN;
  r.payments =
    pay === "full"
      ? [{ id: `${r.id}_p1`, amount: total, method: s.method, timestamp: at, note: "Paid in full at pickup" }]
      : typeof pay === "number"
        ? [{ id: `${r.id}_p1`, amount: money(total * pay), method: s.method, timestamp: at, note: "Advance at pickup" }]
        : pay.map((p, i) => ({ id: `${r.id}_p${i + 1}`, amount: p.amount, method: p.method, timestamp: p.at, note: p.note }));
  return r;
}

const MODEL_KEY = new Map<string, ModelKey>();
const keyOf = (v: Vehicle) => MODEL_KEY.get(v.id)!;

export function speedingFine(rng: Rng): { amount: number; points: number; over: number } {
  const i = Math.min(SPEED_TIERS.length - 1, Math.floor(Math.pow(rng(), 1.8) * SPEED_TIERS.length));
  const [max, amount, points] = SPEED_TIERS[i]!;
  const min = i === 0 ? 6 : SPEED_TIERS[i - 1]![0] + 1;
  return { amount, points, over: int(rng, min, max) };
}

/* ---------------- Seed ---------------- */

export function createSeed(now: number, seed: number = SIM_CONFIG.seed): SeedState {
  const rng = createRng(seed);
  placed.clear();
  const { ago, fromNow } = clock(now);
  const vehicles: Record<string, Vehicle> = {};
  const customers: Record<string, Customer> = {};
  const rentals: Record<string, Rental> = {};
  const fines: Fine[] = [];
  const used = new Set(["Dmitri Volkov", "Rahul Menon", "Emma Thornton", "Wei Zhang", "Oliver Hughes", "Anastasia Sokolova", "Tariq Nasser", "Joshua Dela Cruz", "Fatima Al Shamsi", "Mariam Al Suwaidi"]);

  let cSeq = 0;
  const addCustomer = (p: PersonSpec, extra?: Partial<Customer>) => {
    const c = makeCustomer(rng, `c${String(++cSeq).padStart(2, "0")}`, p, extra);
    customers[c.id] = c;
    return c;
  };
  const addVehicle = (s: VehicleSpec) => {
    MODEL_KEY.set(s.id, s.key);
    const v = makeVehicle(rng, now, s);
    vehicles[v.id] = v;
    return v;
  };
  const addRental = (s: RentalSpec) => {
    const r = makeRental(rng, s);
    rentals[r.id] = r;
    return r;
  };
  const addFine = (r: Rental, type: FineType, amount: number, t: number, status: FineStatus, source: string, description: string, blackPoints?: number) => {
    fines.push({ id: `f_${r.id}_${fines.length}`, rentalId: r.id, vehicleId: r.vehicleId, type, amount, timestamp: t, status, source, description, blackPoints });
  };
  const salik = (r: Rental, gate: string, t: number, status: FineStatus) =>
    addFine(r, "salik", SIM_CONFIG.salikPerGate, t, status, "Salik (RTA)", `Salik gate — ${gate}`);

  /* ===== HERO 1 — Overdue + idle: Range Rover Sport, Dmitri Volkov ===== */
  const v01 = addVehicle({
    id: "v01", key: "rrsport", plate: { emirate: "DXB", code: "N", number: "53729" }, color: "Jet Black", branch: "Dubai Marina", status: "rented",
    telemetry: onRoute(rng, now, "jumeirah-beach-road-loop", { seg: 2, frac: 0.004, dir: 1, parked: true, idleSec: 11 * 60 }),
    fuel: 0.58,
  });
  const dmitri = addCustomer(fromPool("Dmitri Volkov"), { visaType: "Visit visa - 30 days" });
  const r01 = addRental({ id: "r01", vehicle: v01, customer: dmitri, days: 6, dueAt: ago({ h: 2, m: 14 }), extras: [CDW], method: "Visa" });
  salik(r01, "Al Safa", ago({ h: 3, m: 27 }), "unpaid");

  /* ===== HERO 2 — Already immobilised: Camry, Rahul Menon ===== */
  const v02 = addVehicle({
    id: "v02", key: "camry", plate: { emirate: "SHJ", code: "3", number: "41027" }, color: "Pearl White", branch: "Sharjah City Centre", status: "immobilised",
    telemetry: onRoute(rng, now, "dubai-sharjah-e11", { seg: 5, frac: 0.12, dir: 1, immobilised: true, idleSec: spanMs({ d: 1, h: 7, m: 18 }) / 1000 }),
    fuel: 0.27,
  });
  const rahul = addCustomer(fromPool("Rahul Menon"), { unreachable: true, visaType: "Residence visa - Sharjah" });
  const r02 = addRental({ id: "r02", vehicle: v02, customer: rahul, days: 5, dueAt: ago({ d: 3, h: 2, m: 40 }), method: "Mastercard" });
  salik(r02, "Al Mamzar", r02.startAt + spanMs({ d: 1, h: 3, m: 12 }), "unpaid");

  /* ===== HERO 3 — VIP GCC client: G63 AMG, Abdulaziz Al Otaibi ===== */
  const v03 = addVehicle({
    id: "v03", key: "g63", plate: { emirate: "DXB", code: "A", number: "8821" }, color: "Matte Black", branch: "Dubai Marina", status: "rented",
    telemetry: onRoute(rng, now, "sheikh-zayed-road-dxb-auh", { seg: 8, frac: 0.35, dir: 1, speed: 128, steady: true, maxSpeedToday: 154.6 }),
    fuel: 0.64,
  });
  const abdulaziz = addCustomer({ en: "Abdulaziz Al Otaibi", ar: "عبدالعزيز العتيبي", nationality: "Saudi", cc: "SA", kind: "gcc" });
  const r03 = addRental({ id: "r03", vehicle: v03, customer: abdulaziz, days: 9, startAt: ago({ d: 3, h: 18, m: 25 }), extras: [CDW, EXTRA_DRIVER], method: "Apple Pay" });
  salik(r03, "Al Safa", ago({ m: 36 }), "deposit");
  salik(r03, "Al Barsha", ago({ m: 31 }), "deposit");
  addFine(r03, "speeding", 700, ago({ m: 2 }), "unpaid", "Dubai Police / RTA radar", "34 km/h over limit (120 zone) — Sheikh Zayed Road, JLT", 4);

  /* ===== HERO 4 — Long-haul: Land Cruiser GXR, Khalid Al Mazrouei ===== */
  const v04 = addVehicle({
    id: "v04", key: "landcruiser", plate: { emirate: "AUH", code: "10", number: "48213" }, color: "Pearl White", branch: "Al Quoz Head Office", status: "rented",
    telemetry: onRoute(rng, now, "dubai-hatta-e44", { seg: 3, frac: 0.3, dir: 1, speed: 109, steady: true }),
    fuel: 0.71,
  });
  const khalid = addCustomer({ en: "Khalid Al Mazrouei", ar: "خالد المزروعي", nationality: "Emirati", cc: "AE", kind: "emirati" });
  const r04 = addRental({ id: "r04", vehicle: v04, customer: khalid, days: 5, startAt: ago({ d: 1, h: 6, m: 50 }), extras: [CDW], method: "Cash" });
  salik(r04, "Al Safa", ago({ m: 41 }), "deposit");

  /* ===== HERO 5 — Due soon: Tesla Model 3, Emma Thornton ===== */
  const v05 = addVehicle({
    id: "v05", key: "model3", plate: { emirate: "DXB", code: "K", number: "7731" }, color: "Ultra Red", branch: "DXB Terminal 3", status: "rented",
    telemetry: onRoute(rng, now, "dxb-airport-loop", { seg: 2, frac: 0.5, dir: 1, steady: true }),
    fuel: 0.34,
  });
  const emma = addCustomer(fromPool("Emma Thornton"), { visaType: "Visit visa - 30 days" });
  const r05 = addRental({ id: "r05", vehicle: v05, customer: emma, days: 4, dueAt: fromNow({ h: 1, m: 30 }), extras: [GPS], method: "Apple Pay", returnBranch: "DXB Terminal 3" });
  salik(r05, "Al Garhoud Bridge", ago({ h: 2, m: 52 }), "deposit");

  /* ===== HERO 6 — Clean luxury: Porsche Cayenne ===== */
  const v06 = addVehicle({
    id: "v06", key: "cayenne", plate: { emirate: "AJM", code: "C", number: "90412" }, color: "Titanium Grey", branch: "Abu Dhabi Corniche", status: "rented",
    telemetry: onRoute(rng, now, "abu-dhabi-corniche-loop", { seg: 2, frac: 0.55, dir: 1, steady: true }),
  });
  const mariam = addCustomer({ en: "Mariam Al Suwaidi", ar: "مريم السويدي", nationality: "Emirati", cc: "AE", kind: "emirati" });
  addRental({ id: "r06", vehicle: v06, customer: mariam, days: 4, startAt: ago({ d: 1, h: 3, m: 35 }), extras: [CDW], method: "Mastercard" });

  /* ===== HERO 7 — Document issue: Nissan Patrol, Wei Zhang ===== */
  const v07 = addVehicle({
    id: "v07", key: "patrol", plate: { emirate: "DXB", code: "R", number: "20964" }, color: "Desert Sand", branch: "Dubai Marina", status: "rented",
    telemetry: onRoute(rng, now, "palm-jumeirah", { seg: 1, frac: 0.45, steady: true }),
  });
  const wei = addCustomer(fromPool("Wei Zhang"), { visaType: "Tourist multiple entry" });
  addRental({ id: "r07", vehicle: v07, customer: wei, days: 3, startAt: ago({ h: 22, m: 40 }), extras: [CDW], method: "Visa", docs: { licence: "expired" } });

  /* ===== HERO 8 — Parking + fuel fines: Hyundai Tucson, Fatima Al Shamsi ===== */
  const v08 = addVehicle({
    id: "v08", key: "tucson", plate: { emirate: "RAK", code: "D", number: "61385" }, color: "Midnight Blue", branch: "Abu Dhabi Corniche", status: "rented",
    telemetry: onRoute(rng, now, "yas-saadiyat", { seg: 2, frac: 0.4 }),
  });
  const fatima = addCustomer({ en: "Fatima Al Shamsi", ar: "فاطمة الشامسي", nationality: "Emirati", cc: "AE", kind: "emirati" });
  const r08 = addRental({ id: "r08", vehicle: v08, customer: fatima, days: 6, startAt: ago({ d: 4, h: 2, m: 15 }), extras: [CHILD_SEAT], method: "Visa" });
  addFine(r08, "parking", 150, ago({ d: 1, h: 5, m: 20 }), "unpaid", "Abu Dhabi Mawaqif (ITC)", "Parking without payment — Al Wahda Mall, Abu Dhabi");
  addFine(r08, "fuel", 85, ago({ h: 20, m: 10 }), "unpaid", "Abu Dhabi Corniche branch", "Fuel shortfall — mid-rental service check");

  /* ===== FILLER — named narrative rentals ===== */
  const v09 = addVehicle({ id: "v09", key: "mustang", color: "Burgundy", branch: "Dubai Marina", status: "rented", telemetry: onRoute(rng, now, "marina-downtown", { seg: 2 }) });
  const oliver = addCustomer(fromPool("Oliver Hughes"), { visaType: "Visit visa - 30 days" });
  const r09 = addRental({
    id: "r09", vehicle: v09, customer: oliver, days: 7, startAt: ago({ d: 2, h: 4, m: 35 }), method: "Apple Pay",
    pay: [
      { amount: 1617, method: "Visa", at: ago({ d: 2, h: 4, m: 26 }), note: "Advance at pickup" },
      { amount: 3675, method: "Apple Pay", at: ago({ m: 18 }), note: "Balance settled" },
    ],
  });

  const v10 = addVehicle({
    id: "v10", key: "seltos", color: "Titanium Grey", branch: "Dubai Marina", status: "rented",
    telemetry: onRoute(rng, now, "marina-downtown", { seg: 0, frac: 0.006, dir: 1, parked: true, idleSec: 4 * 60 + 25 }),
  });
  const anastasia = addCustomer(fromPool("Anastasia Sokolova"), { visaType: "Visit visa - 90 days" });
  const r10 = addRental({ id: "r10", vehicle: v10, customer: anastasia, days: 3, dueAt: ago({ d: 1, h: 4 }), extras: [CDW], method: "Visa" });
  salik(r10, "Al Barsha", r10.dueAt - spanMs({ h: 5, m: 12 }), "unpaid");

  const v11 = addVehicle({ id: "v11", key: "pajero", color: "Desert Sand", branch: "Sharjah City Centre", status: "rented", telemetry: onRoute(rng, now, "dubai-sharjah-e11", { seg: 2, steady: true }) });
  const tariq = addCustomer(fromPool("Tariq Nasser"), { visaType: "Residence visa - Sharjah" });
  const r11 = addRental({ id: "r11", vehicle: v11, customer: tariq, days: 2, dueAt: ago({ m: 38 }), extras: [CHILD_SEAT], method: "Mastercard" });
  salik(r11, "Al Mamzar", ago({ h: 1, m: 12 }), "unpaid");

  /* ===== FILLER — generated rentals ===== */
  const FILLER: { id: string; key: ModelKey; route: string; branch: Branch; days: number; start?: Span; due?: Span; mulkiyaDays?: number }[] = [
    { id: "v12", key: "rrsport", route: "jebelali-dubaimall", branch: "Al Quoz Head Office", days: 5, start: { d: 2, h: 7, m: 10 } },
    { id: "v13", key: "landcruiser", route: "dubai-fujairah-e84", branch: "Dubai Marina", days: 4, start: { d: 1, h: 1, m: 25 } },
    { id: "v14", key: "s500", route: "sheikh-zayed-road-dxb-auh", branch: "DXB Terminal 3", days: 7, start: { d: 3, h: 5, m: 50 } },
    { id: "v15", key: "x5", route: "alain-jebel-hafeet", branch: "Abu Dhabi Corniche", days: 3, start: { h: 19, m: 5 } },
    { id: "v16", key: "c300", route: "abu-dhabi-corniche-loop", branch: "Abu Dhabi Corniche", days: 4, start: { d: 2, h: 2, m: 45 }, mulkiyaDays: 9 },
    { id: "v17", key: "fortuner", route: "rak-jebel-jais", branch: "Sharjah City Centre", days: 3, start: { d: 1, h: 9, m: 30 } },
    { id: "v18", key: "corolla", route: "dxb-airport-loop", branch: "DXB Terminal 3", days: 6, start: { m: 47 } },
    { id: "v19", key: "sunny", route: "dubai-sharjah-e11", branch: "Sharjah City Centre", days: 8, start: { d: 4, h: 3, m: 20 } },
    { id: "v20", key: "model3", route: "palm-jumeirah", branch: "Dubai Marina", days: 2, due: { m: 40 } },
    { id: "v21", key: "camry", route: "jebelali-dubaimall", branch: "Al Quoz Head Office", days: 3, due: { h: 1, m: 55 } },
    { id: "v22", key: "tucson", route: "yas-saadiyat", branch: "Abu Dhabi Corniche", days: 5, start: { d: 2, h: 11, m: 15 } },
  ];
  const fillerRentals: Rental[] = [];
  FILLER.forEach((f, i) => {
    const v = addVehicle({
      id: f.id, key: f.key, branch: f.branch, status: "rented", mulkiyaDays: f.mulkiyaDays,
      telemetry: onRoute(rng, now, f.route), fuel: f.key === "model3" ? 0.71 : undefined,
    });
    const c = addCustomer(poolPerson(rng, used));
    const local = c.vip && c.type === "resident";
    const method: PaymentMethod = local && chance(rng, 0.4) ? "Cash" : weighted(rng, [["Visa", 40], ["Mastercard", 30], ["Apple Pay", 30]] as const);
    const extras = [CDW, CHILD_SEAT, EXTRA_DRIVER, GPS].filter(() => chance(rng, 0.3)).slice(0, 2);
    const r = addRental({
      id: `r${f.id.slice(1)}`, vehicle: v, customer: c, days: f.days, method, extras,
      startAt: f.start ? ago(f.start) : undefined, dueAt: f.due ? fromNow(f.due) : undefined,
      pay: chance(rng, 0.65) ? "full" : range(rng, 0.35, 0.7),
    });
    fillerRentals.push(r);
    const elapsed = now - r.startAt;
    const salikCount = elapsed > 3 * HOUR ? int(rng, 0, 3) : 0;
    for (let s = 0; s < salikCount; s++) salik(r, pick(rng, SALIK_GATES), r.startAt + range(rng, 0.1, 0.95) * elapsed, chance(rng, 0.6) ? "deposit" : "unpaid");
    if (!c.vip && elapsed > 6 * HOUR && i % 4 === 1) {
      const sp = speedingFine(rng);
      addFine(r, "speeding", sp.amount, r.startAt + range(rng, 0.2, 0.8) * elapsed, "unpaid", "Dubai Police / RTA radar", `${sp.over} km/h over limit — ${pick(rng, RADAR_LOCATIONS)}`, sp.points || undefined);
    }
    if (!c.vip && elapsed > 6 * HOUR && i % 5 === 2) {
      addFine(r, "parking", 150, r.startAt + range(rng, 0.2, 0.8) * elapsed, "unpaid", "Dubai Municipality / Mawaqif", "Parking without payment — Business Bay");
    }
  });

  /* ===== Yard — completed rentals ===== */
  const YARD: { id: string; key: ModelKey; branch: Branch; status: VehicleStatus; returned: Span; days: number; plate?: Plate; color?: ColorName; person?: string; insuranceDays?: number }[] = [
    { id: "v23", key: "corolla", branch: "DXB Terminal 3", status: "available", returned: { m: 26 }, days: 4, plate: { emirate: "DXB", code: "S", number: "33198" }, color: "Pearl White", person: "Joshua Dela Cruz" },
    { id: "v24", key: "bmw520", branch: "Abu Dhabi Corniche", status: "available", returned: { h: 2, m: 10 }, days: 3 },
    { id: "v25", key: "c300", branch: "Dubai Marina", status: "available", returned: { d: 1, h: 3, m: 5 }, days: 5, insuranceDays: 12 },
    { id: "v26", key: "sunny", branch: "Sharjah City Centre", status: "available", returned: { d: 2, h: 6, m: 40 }, days: 6 },
    { id: "v27", key: "seltos", branch: "Al Quoz Head Office", status: "maintenance", returned: { d: 3, h: 1, m: 15 }, days: 4 },
    { id: "v28", key: "corolla", branch: "Al Quoz Head Office", status: "maintenance", returned: { d: 4, h: 5, m: 50 }, days: 7 },
  ];
  YARD.forEach((y, i) => {
    const v = addVehicle({ id: y.id, key: y.key, branch: y.branch, status: y.status, plate: y.plate, color: y.color, insuranceDays: y.insuranceDays, telemetry: atBranch(rng, y.branch, now) });
    const c = addCustomer(y.person ? fromPool(y.person) : poolPerson(rng, used));
    const returnedAt = ago(y.returned);
    const dueAt = returnedAt + (i === 4 ? -int(rng, 70, 160) : int(rng, 25, 190)) * MIN;
    const method: PaymentMethod = c.vip && c.type === "resident" && i === 3 ? "Cash" : pick(rng, CARD_METHODS);
    const r = addRental({ id: `r${y.id.slice(1)}`, vehicle: v, customer: c, days: y.days, dueAt, returnedAt, method, extras: chance(rng, 0.4) ? [CDW] : [] });
    if (i % 2 === 1) addFine(r, "fuel", int(rng, 55, 195), returnedAt + 9 * MIN, "deposit", `${r.returnBranch} branch`, "Fuel shortfall at return (refuel + service fee)");
    if (i === 2) addFine(r, "cleaning", 150, returnedAt + 14 * MIN, "deposit", `${r.returnBranch} branch`, "Interior cleaning fee — sand and food stains");
  });
  fines.sort((a, b) => b.timestamp - a.timestamp);

  /* ===== Contract numbers — sequential by pickup time, r09 = FF-2026-004281 ===== */
  const ordered = Object.values(rentals).sort((a, b) => a.startAt - b.startAt);
  const base = 4281 - ordered.findIndex((r) => r.id === "r09");
  ordered.forEach((r, i) => {
    r.contractNo = `FF-2026-${String(base + i).padStart(6, "0")}`;
    r.documents = r.documents.map((d) => (d.kind === "agreement" ? { ...d, reference: r.contractNo } : d));
  });
  const rentalIds = Object.keys(rentals).sort();
  const vehicleIds = Object.keys(vehicles).sort();

  /* ===== Revenue ledger — 14 days, Thu–Sat peaks, luxury ≈ 55% ===== */
  const ledger: LedgerEntry[] = [];
  const WEEKDAY = [0.82, 0.6, 0.62, 0.78, 1.0, 0.97, 1.0]; // Sun..Sat
  const todayStart = gstDayStart(now);
  const dayInfo = Array.from({ length: 14 }, (_, d) => {
    const dayStart = todayStart - d * DAY;
    const frac = d === 0 ? (now - dayStart) / DAY : 1;
    return { d, dayStart, frac, factor: WEEKDAY[gstWeekday(dayStart + HOUR)]! * frac * (d < 7 ? 1 : 1 / 1.145) * range(rng, 0.95, 1.05) };
  });
  const weekFactor = dayInfo.slice(0, 7).reduce((s, x) => s + x.factor, 0);
  const perUnit = (80_000 * range(rng, 0.98, 1.06)) / weekFactor;
  const flagship = vehicleIds.filter((id) => "flagship" in CATALOG[MODEL_KEY.get(id)!]);
  const others = vehicleIds.filter((id) => !flagship.includes(id));
  const weightOf = (id: string) => vehicles[id]!.dailyRate * (id === "v03" ? 1.15 : 1);
  const split = (ids: string[], amount: number, d: number, dayStart: number, dayEnd: number) => {
    const w = ids.map((id) => weightOf(id) * range(rng, 0.6, 1.4));
    const sum = w.reduce((a, b) => a + b, 0);
    ids.forEach((id, k) => ledger.push({ id: `l_${d}_${id}`, t: dayStart + rng() * (dayEnd - dayStart), amount: money((amount * w[k]!) / sum), kind: "rental", vehicleId: id }));
  };
  for (const { d, dayStart, factor } of dayInfo) {
    const dayEnd = d === 0 ? now : dayStart + DAY;
    const rental = perUnit * factor;
    split(flagship, rental * 0.55, d, dayStart, dayEnd);
    split(others, rental * 0.45, d, dayStart, dayEnd);
    let extras = rental * range(rng, 0.05, 0.07);
    for (let k = 0; extras > 1; k++) {
      const amt = money(Math.min(extras, range(rng, 85, 420)));
      ledger.push({ id: `l_${d}_x${k}`, t: dayStart + rng() * (dayEnd - dayStart), amount: amt, kind: "extra", vehicleId: pick(rng, vehicleIds) });
      extras -= amt;
    }
    let fineAmt = rental * range(rng, 0.02, 0.04);
    for (let k = 0; fineAmt > 1; k++) {
      const amt = Math.min(fineAmt, pick(rng, [4, 8, 12, 150, 300, 600, 85.5, 162.75]));
      ledger.push({ id: `l_${d}_f${k}`, t: dayStart + rng() * (dayEnd - dayStart), amount: money(amt), kind: "fine", vehicleId: pick(rng, others) });
      fineAmt -= amt;
    }
  }
  ledger.sort((a, b) => a.t - b.t);

  /* ===== Live feed — 12 events in the last 3 hours ===== */
  const vShort = (v: Vehicle) => `${CATALOG[keyOf(v)].short} ${plateLabel(v.plate)}`;
  const v18 = vehicles.v18!;
  const r18 = rentals.r18!;
  const v23 = vehicles.v23!;
  const v24 = vehicles.v24!;
  const r24 = rentals.r24!;
  const lastPay = fillerRentals.find((r) => r.id !== "r18" && r.payments.length === 1 && r.payments[0]!.note === "Advance at pickup") ?? fillerRentals[0]!;
  const lastPayAmt = money(rentalCharges(lastPay).total - lastPay.payments[0]!.amount);
  lastPay.payments.push({ id: `${lastPay.id}_p2`, amount: lastPayAmt, method: lastPay.paymentMethod, timestamp: ago({ h: 2, m: 31 }), note: "Balance settled" });
  const events: ActivityEvent[] = [
    { id: "e01", t: ago({ m: 2 }), kind: "fine", title: "Speeding fine · AED 700 · 4 black points", detail: `${vShort(v03)} · Sheikh Zayed Road, JLT radar`, amount: 700, vehicleId: "v03" },
    { id: "e02", t: ago({ m: 11 }), kind: "alert", title: "Ignition off — overdue vehicle", detail: `${vShort(v01)} · Jumeirah Beach Road, near La Mer`, vehicleId: "v01" },
    { id: "e03", t: ago({ m: 18 }), kind: "payment", title: "Payment received · Apple Pay", detail: `Contract ${r09.contractNo} · ${oliver.name}`, amount: 3675, vehicleId: "v09" },
    { id: "e04", t: ago({ m: 26 }), kind: "return", title: "Return completed at DXB Terminal 3", detail: `${vShort(v23)} · ${customers[rentals.r23!.customerId]!.name}`, vehicleId: "v23" },
    { id: "e05", t: ago({ m: 41 }), kind: "fine", title: "Salik charge · Al Safa gate", detail: vShort(v04), amount: 4, vehicleId: "v04" },
    { id: "e06", t: ago({ m: 47 }), kind: "pickup", title: "Pickup at DXB Terminal 3", detail: `${vShort(v18)} · ${customers[r18.customerId]!.name} · ${r18.contractNo}`, vehicleId: "v18" },
    { id: "e07", t: ago({ h: 1, m: 12 }), kind: "fine", title: "Salik charge · Al Mamzar gate", detail: vShort(v11), amount: 4, vehicleId: "v11" },
    { id: "e08", t: r01.dueAt + SIM_CONFIG.overdueGraceMin * MIN, kind: "alert", title: "Overdue — grace period ended", detail: `${vShort(v01)} · ${dmitri.name} · ${r01.contractNo}`, vehicleId: "v01" },
    { id: "e09", t: ago({ h: 2, m: 10 }), kind: "return", title: "Return completed at Abu Dhabi Corniche", detail: `${vShort(v24)} · ${customers[r24.customerId]!.name}`, vehicleId: "v24" },
    { id: "e10", t: ago({ h: 2, m: 31 }), kind: "payment", title: `Payment received · ${lastPay.paymentMethod}`, detail: `Contract ${lastPay.contractNo} · ${customers[lastPay.customerId]!.name}`, amount: lastPayAmt, vehicleId: lastPay.vehicleId },
    { id: "e11", t: ago({ h: 2, m: 40 }), kind: "message", title: "Return reminder sent", detail: `${emma.name} · due at DXB Terminal 3`, vehicleId: "v05" },
    { id: "e12", t: ago({ h: 2, m: 52 }), kind: "fine", title: "Salik charge · Al Garhoud Bridge gate", detail: vShort(v05), amount: 4, vehicleId: "v05" },
  ];

  /* ===== Audit ===== */
  const audit: AuditEntry[] = [
    { id: "a_seed_3", t: ago({ d: 1, h: 1, m: 4 }), actor: "A. Al Hashimi", role: "Fleet Manager", action: "immobilise", vehicleId: "v02", rentalId: "r02", reason: "Overdue, no response", commandId: "cmd_seed_3" },
    { id: "a_seed_2", t: ago({ d: 1, h: 4, m: 37 }), actor: "Noura Al Ketbi", role: "Operations Agent", action: "message", vehicleId: "v02", rentalId: "r02", reason: "Third call attempt — phone switched off. SMS + WhatsApp sent." },
    { id: "a_seed_1", t: ago({ d: 2, h: 2, m: 15 }), actor: "Noura Al Ketbi", role: "Operations Agent", action: "message", vehicleId: "v02", rentalId: "r02", reason: "Return overdue — please contact Falcon Fleet on +971 4 555 0199." },
  ];

  return { vehicles, vehicleIds, customers, rentals, rentalIds, fines, ledger, events, audit };
}
