import { GST_OFFSET_MS, TIMEZONE } from "./config";

const aedFmt = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const aedFmt0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export const formatAED = (v: number, decimals = true) => `AED ${(decimals ? aedFmt : aedFmt0).format(v)}`;
export const formatNumber = (v: number, d = 0) =>
  new Intl.NumberFormat("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);

export const formatCompactAED = (v: number) => {
  if (Math.abs(v) >= 1000) return `AED ${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k`;
  return `AED ${Math.round(v)}`;
};

const timeFmt = new Intl.DateTimeFormat("en-US", { timeZone: TIMEZONE, hour: "numeric", minute: "2-digit", hour12: true });
const timeSecFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
});
const dateFmt = new Intl.DateTimeFormat("en-US", { timeZone: TIMEZONE, day: "numeric", month: "short" });
const dateYearFmt = new Intl.DateTimeFormat("en-US", { timeZone: TIMEZONE, day: "numeric", month: "short", year: "numeric" });
const weekdayFmt = new Intl.DateTimeFormat("en-US", { timeZone: TIMEZONE, weekday: "short" });
const fullDateFmt = new Intl.DateTimeFormat("en-US", { timeZone: TIMEZONE, weekday: "long", day: "numeric", month: "long" });

export const fmtTime = (t: number) => timeFmt.format(t);
export const fmtClock = (t: number) => timeSecFmt.format(t);
export const fmtDate = (t: number) => dateFmt.format(t);
export const fmtDateYear = (t: number) => dateYearFmt.format(t);
export const fmtDateTime = (t: number) => `${dateFmt.format(t)}, ${timeFmt.format(t)}`;
export const fmtWeekday = (t: number) => weekdayFmt.format(t);
export const fmtFullDate = (t: number) => fullDateFmt.format(t);

/** Day index in GST — stable bucket key. */
export const gstDay = (t: number) => Math.floor((t + GST_OFFSET_MS) / 86_400_000);
/** 0 = Sunday … 6 = Saturday, in GST */
export const gstWeekday = (t: number) => new Date(t + GST_OFFSET_MS).getUTCDay();
export const gstDayStart = (t: number) => gstDay(t) * 86_400_000 - GST_OFFSET_MS;

const pad = (n: number) => String(Math.floor(n)).padStart(2, "0");

/** "02h 14m" / "3d 05h" / "12m 08s" */
export function fmtDuration(ms: number, withSeconds = false) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}d ${pad(h)}h ${pad(m)}m`;
  if (h > 0) return withSeconds ? `${pad(h)}h ${pad(m)}m ${pad(sec)}s` : `${pad(h)}h ${pad(m)}m`;
  return `${pad(m)}m ${pad(sec)}s`;
}

export function fmtAgo(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 5) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export function fmtCountdownDays(ms: number) {
  const days = Math.ceil(ms / 86_400_000);
  if (days < 0) return `Expired ${Math.abs(days)}d ago`;
  if (days === 0) return "Expires today";
  return `${days}d left`;
}

export function headingLabel(deg: number) {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round((((deg % 360) + 360) % 360) / 45) % 8]!;
}
