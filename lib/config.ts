/** Single place to rebrand the demo. */
export const BRAND = {
  name: "Falcon Fleet",
  shortName: "FF",
  tagline: "Private fleet operations",
  managerName: "Ahmed Al Hashimi",
  managerNameAr: "أحمد الهاشمي",
  managerRole: "Fleet Manager",
  supportPhone: "+971 4 555 0199",
} as const;

export const SIM_CONFIG = {
  seed: 20260419,
  tickMs: 1000,
  fakeLoadMs: 650,
  idleThresholdSec: 5 * 60,
  overdueGraceMin: 30,
  overdueHourlyFine: 150,
  overdueDailyMultiplier: 1.5,
  salikPerGate: 4,
  vatRate: 0.05,
  fineIntervalSec: [20, 40] as const,
  paymentIntervalSec: [35, 60] as const,
  trailMeters: 1200,
} as const;

export const TIMEZONE = "Asia/Dubai";
export const GST_OFFSET_MS = 4 * 60 * 60 * 1000;
