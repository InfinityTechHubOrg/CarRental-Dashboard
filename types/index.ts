export type Emirate = "DXB" | "AUH" | "SHJ" | "AJM" | "RAK" | "FUJ" | "UAQ";

export interface Bilingual {
  en: string;
  ar: string;
}

export interface Plate {
  emirate: Emirate;
  code: string;
  number: string;
}

export type VehicleStatus = "rented" | "available" | "maintenance" | "immobilised";
export type VehicleCategory = "Economy" | "Sedan" | "SUV" | "Luxury" | "Sports" | "Electric";

export interface Telemetry {
  lat: number;
  lng: number;
  speed: number;
  heading: number;
  ignition: boolean;
  idleSeconds: number;
  lastUpdate: number;
  routeId: string;
  /** metres along the route road geometry */
  distanceAlong: number;
  direction: 1 | -1;
  /** index of the route waypoint whose segment the vehicle is on */
  segment: number;
  /** 0..1 driver temperament: where in the road-class speed band this vehicle cruises */
  cruise: number;
  /** sim timestamp until which the vehicle stays stopped (0 = moving) */
  stopUntil: number;
  /** parked indefinitely (customer left the car) */
  parked: boolean;
  immobilised: boolean;
  locationLabel: string;
  locationLabelAr: string;
  distanceToday: number;
  maxSpeedToday: number;
  idleToday: number;
  salikToday: number;
  geofenceAlerts: number;
  speedSamples: number;
  speedSum: number;
}

export interface MaintenanceItem {
  id: string;
  title: string;
  date: number;
  odometer: number;
  cost: number;
  status: "done" | "scheduled" | "overdue";
  workshop: string;
}

export interface Vehicle {
  id: string;
  make: string;
  model: string;
  year: number;
  color: string;
  colorHex: string;
  vin: string;
  mileage: number;
  fuelLevel: number;
  isEV: boolean;
  category: VehicleCategory;
  plate: Plate;
  dailyRate: number;
  status: VehicleStatus;
  homeBranch: Branch;
  mulkiyaExpiry: number;
  insuranceExpiry: number;
  insurer: string;
  maintenance: MaintenanceItem[];
  telemetry: Telemetry;
}

export type CustomerType = "resident" | "tourist";

export interface Customer {
  id: string;
  /** English display name */
  name: string;
  nameAr: string;
  /** Name in native script where it differs, e.g. 张伟 */
  nameNative?: string;
  vip?: boolean;
  unreachable?: boolean;
  nationality: string;
  countryCode: string;
  phone: string;
  email: string;
  type: CustomerType;
  emiratesId?: string;
  passportNo?: string;
  visaType?: string;
  licenceType: "UAE" | "GCC" | "IDP";
  licenceNo: string;
}

export type DocStatus = "verified" | "pending" | "expired";
export type DocKind = "identity" | "licence" | "card" | "agreement" | "deposit";

export interface DocumentItem {
  id: string;
  kind: DocKind;
  label: string;
  reference: string;
  status: DocStatus;
  updatedAt: number;
}

export type FineType = "overdue" | "salik" | "speeding" | "parking" | "fuel" | "phone" | "cleaning";
export type FineStatus = "unpaid" | "deposit" | "paid";

export interface Fine {
  id: string;
  rentalId: string;
  vehicleId: string;
  type: FineType;
  amount: number;
  timestamp: number;
  status: FineStatus;
  source: string;
  description: string;
  blackPoints?: number;
  live?: boolean;
}

export type PaymentMethod = "Visa" | "Mastercard" | "Apple Pay" | "Cash";

export interface Payment {
  id: string;
  amount: number;
  method: PaymentMethod;
  timestamp: number;
  note: string;
}

export type Branch = "Dubai Marina" | "DXB Terminal 3" | "Abu Dhabi Corniche" | "Sharjah City Centre" | "Al Quoz Head Office";

export interface RentalExtra {
  label: string;
  perDay: number;
}

export interface Rental {
  id: string;
  contractNo: string;
  vehicleId: string;
  customerId: string;
  startAt: number;
  dueAt: number;
  returnedAt?: number;
  dailyRate: number;
  bookedDays: number;
  deposit: number;
  paymentMethod: PaymentMethod;
  pickupBranch: Branch;
  returnBranch: Branch;
  payments: Payment[];
  documents: DocumentItem[];
  extras: RentalExtra[];
}

export type RentalStatus = "active" | "due-soon" | "overdue" | "completed";

export interface TripPoint {
  lat: number;
  lng: number;
  t: number;
  speed: number;
  heading: number;
}

export interface Trip {
  id: string;
  vehicleId: string;
  startAt: number;
  endAt: number;
  from: string;
  to: string;
  distanceKm: number;
  maxSpeed: number;
  avgSpeed: number;
  idleStops: number;
  /** Notable named stops, e.g. Hatta Dam for 42 min */
  stops?: (Bilingual & { minutes: number })[];
  points: TripPoint[];
}

export type CommandStage = "sending" | "awaiting-ack" | "engaged" | "released";

export interface ImmobiliserCommand {
  id: string;
  vehicleId: string;
  type: "immobilise" | "re-enable";
  issuedAt: number;
  ackAt?: number;
  stage: CommandStage;
  actor: string;
  reason: string;
}

export type AuditAction = "immobilise" | "re-enable" | "message" | "returned";

export interface AuditEntry {
  id: string;
  t: number;
  actor: string;
  role: string;
  action: AuditAction;
  vehicleId: string;
  rentalId?: string;
  reason: string;
  commandId?: string;
}

export type ActivityKind = "pickup" | "return" | "fine" | "payment" | "immobilise" | "re-enable" | "alert" | "message";

export interface ActivityEvent {
  id: string;
  t: number;
  kind: ActivityKind;
  title: string;
  detail: string;
  amount?: number;
  vehicleId?: string;
}

export type LedgerKind = "rental" | "fine" | "extra";

export interface LedgerEntry {
  id: string;
  t: number;
  amount: number;
  kind: LedgerKind;
  vehicleId: string;
}

export interface RouteWaypoint {
  lat: number;
  lng: number;
  /** attributes of the segment starting at this waypoint */
  road: string;
  roadAr: string;
  limit: number;
  salik?: string;
  border?: boolean;
}

export interface RouteDef {
  id: string;
  name: string;
  /** ends where it starts, so vehicles repeat it forever instead of reversing */
  loop?: boolean;
  /** indices of `points` OSRM routes through (default: all); the rest only label the road */
  via?: number[];
  points: RouteWaypoint[];
}
