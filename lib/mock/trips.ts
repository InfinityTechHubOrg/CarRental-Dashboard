import { bearing, haversine } from "@/lib/geo";
import { createRng, hashString, int, pick, range, type Rng } from "@/lib/random";
import { slice, waypointAt, type RoutePath } from "@/lib/simulation/routeFollower";
import type { Trip, TripPoint } from "@/types";
import { ROUTE_IDS, ROUTES } from "./routes";

const DAY = 86_400_000;
const cache = new Map<string, Trip[]>();

/** Every road vertex between startD and endD, timed evenly by distance, so replay hugs the road. */
function roadPoints(rng: Rng, route: RoutePath, startD: number, endD: number, t0: number, durMs: number, stops: boolean) {
  const coords = slice(route, startD, endD);
  const dir = endD >= startD ? 1 : -1;
  const cum = [0];
  for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1]! + haversine(coords[i - 1]![1], coords[i - 1]![0], coords[i]![1], coords[i]![0]));
  const total = cum[cum.length - 1]! || 1;
  const points: TripPoint[] = [];
  let maxSpeed = 0;
  let idleStops = 0;
  let wasStopped = false;
  let f = range(rng, 0.65, 1.12);
  let sinceRoll = 0;
  let heading = 0;
  coords.forEach(([lng, lat], i) => {
    const seg = i > 0 ? cum[i]! - cum[i - 1]! : 0;
    sinceRoll += seg;
    if (sinceRoll > 600) {
      f = range(rng, 0.65, 1.12);
      sinceRoll = 0;
    }
    const last = i === coords.length - 1;
    const limit = waypointAt(route, startD + dir * cum[i]!).limit;
    const stopped = stops && i > 2 && !last && rng() < (0.035 * seg) / 350;
    const speed = i === 0 || last || stopped ? 0 : Math.min(limit + 18, Math.max(12, limit * f));
    if (stopped && !wasStopped) idleStops++;
    wasStopped = stopped;
    maxSpeed = Math.max(maxSpeed, speed);
    const next = coords[i + 1];
    if (next) heading = bearing(lat, lng, next[1], next[0]);
    points.push({ lat, lng, t: t0 + (durMs * cum[i]!) / total, speed, heading });
  });
  return { points, maxSpeed, idleStops };
}

/** Deterministic 7-day trip history for a vehicle, anchored to the demo start time. */
export function getTrips(vehicleId: string, anchor: number): Trip[] {
  const key = `${vehicleId}_${Math.floor(anchor / 60000)}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const rng = createRng(hashString(vehicleId) ^ 0x5eed);
  const trips: Trip[] = [];
  for (let d = 0; d < 7; d++) {
    const count = int(rng, 1, 4);
    let cursor = anchor - d * DAY - 22 * 3600_000 + int(rng, 0, 3) * 3600_000;
    for (let k = 0; k < count; k++) {
      const route = ROUTES[pick(rng, ROUTE_IDS)]!;
      const span = Math.min(route.length * range(rng, 0.35, 0.95), 70_000);
      const forward = rng() < 0.5;
      const startD = forward ? range(rng, 0, route.length - span) : range(rng, span, route.length);
      const endD = forward ? startD + span : startD - span;
      const avgTarget = range(rng, 48, 96);
      const durationMs = (span / 1000 / avgTarget) * 3600_000;
      const startAt = cursor + int(rng, 20, 160) * 60_000;
      if (startAt + durationMs > anchor) break;
      const { points, maxSpeed, idleStops } = roadPoints(rng, route, startD, endD, startAt, durationMs, true);
      trips.push({
        id: `${vehicleId}_t${d}_${k}`,
        vehicleId,
        startAt,
        endAt: startAt + durationMs,
        from: waypointAt(route, startD).road,
        to: waypointAt(route, endD).road,
        distanceKm: span / 1000,
        maxSpeed,
        avgSpeed: avgTarget,
        idleStops,
        points,
      });
      cursor = startAt + durationMs;
    }
  }
  const result = vehicleId === "v04" ? withHattaTrip(trips, anchor) : trips;
  result.sort((a, b) => b.startAt - a.startAt);
  cache.set(key, result);
  return result;
}

/** Land Cruiser hero: yesterday's Dubai → Hatta Dam round trip with a 42-minute stop at the dam. */
function withHattaTrip(trips: Trip[], anchor: number): Trip[] {
  const route = ROUTES["dubai-hatta-e44"]!;
  const rng = createRng(0x4a77a);
  const startAt = anchor - 22 * 3600_000 - 40 * 60_000;
  const outMs = 63 * 60_000;
  const stopMs = 42 * 60_000;
  const backMs = 58 * 60_000;
  const endAt = startAt + outMs + stopMs + backMs;
  const out = roadPoints(rng, route, 0, route.length, startAt, outMs, false);
  const back = roadPoints(rng, route, route.length, 0, startAt + outMs + stopMs, backMs, false);
  const hatta: Trip = {
    id: "v04_hatta",
    vehicleId: "v04",
    startAt,
    endAt,
    from: route.points[0]!.road,
    to: "Hatta Dam",
    distanceKm: (route.length * 2) / 1000,
    maxSpeed: Math.max(out.maxSpeed, back.maxSpeed),
    avgSpeed: (route.length * 2) / 1000 / ((outMs + backMs) / 3600_000),
    idleStops: 1,
    stops: [{ en: "Hatta Dam", ar: "سد حتا", minutes: 42 }],
    points: [...out.points, ...back.points],
  };
  return [...trips.filter((t) => t.endAt < startAt || t.startAt > endAt), hatta];
}
