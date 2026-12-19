import { bearing, haversine } from "@/lib/geo";
import { clamp, lerpAngle } from "@/lib/utils";
import type { RouteDef, RouteWaypoint } from "@/types";

/** Shape of lib/mock/routes/<id>.json, written by scripts/fetch-routes.ts. */
export interface RouteGeometry {
  name: string;
  coordinates: [number, number][];
  distanceMeters: number;
  waypointDistances: number[];
}

export interface RoutePath {
  id: string;
  name: string;
  loop: boolean;
  /** road geometry, [lng, lat] */
  coords: [number, number][];
  /** cumulative metres at each vertex — enables O(log n) lookup */
  cum: number[];
  length: number;
  points: RouteWaypoint[];
  /** metres along `coords` where each waypoint's segment starts */
  wpDist: number[];
}

export interface RoutePoint {
  lat: number;
  lng: number;
}

export function buildRoute(def: RouteDef, geo: RouteGeometry): RoutePath {
  const coords = geo.coordinates;
  const cum = [0];
  for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1]! + haversine(coords[i - 1]![1], coords[i - 1]![0], coords[i]![1], coords[i]![0]));
  const length = cum[cum.length - 1]!;
  return { id: def.id, name: def.name, loop: !!def.loop, coords, cum, length, points: def.points, wpDist: geo.waypointDistances.map((d) => Math.min(d, length)) };
}

/** Last index i with arr[i] <= x. */
function floorIndex(arr: number[], x: number) {
  let lo = 0;
  let hi = arr.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (arr[mid]! <= x) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export function normalize(r: RoutePath, d: number) {
  return r.loop ? ((d % r.length) + r.length) % r.length : clamp(d, 0, r.length);
}

export function pointAt(r: RoutePath, d: number): RoutePoint {
  const x = normalize(r, d);
  const i = Math.min(floorIndex(r.cum, x), r.coords.length - 2);
  const a = r.coords[i]!;
  const b = r.coords[i + 1] ?? a;
  const t = (x - r.cum[i]!) / (r.cum[i + 1]! - r.cum[i]! || 1);
  return { lng: a[0] + (b[0] - a[0]) * t, lat: a[1] + (b[1] - a[1]) * t };
}

/** Travel bearing at `d`, looking `ahead` metres down the road. */
export function headingAt(r: RoutePath, d: number, dir: 1 | -1, ahead = 25) {
  let from = d;
  let to = d + dir * ahead;
  if (!r.loop && (to < 0 || to > r.length)) {
    to = d;
    from = d - dir * ahead;
  }
  const a = pointAt(r, from);
  const b = pointAt(r, to);
  return bearing(a.lat, a.lng, b.lat, b.lng);
}

export function waypointIndexAt(r: RoutePath, d: number) {
  return floorIndex(r.wpDist, normalize(r, d));
}

export function waypointAt(r: RoutePath, d: number) {
  return r.points[waypointIndexAt(r, d)]!;
}

/** Move `metres` along the route: loops wrap around, point-to-point routes bounce at either end. */
export function advance(r: RoutePath, d: number, dir: 1 | -1, metres: number): { d: number; dir: 1 | -1 } {
  const x = d + dir * metres;
  if (r.loop) return { d: normalize(r, x), dir };
  if (x > r.length) return { d: Math.max(0, 2 * r.length - x), dir: -1 };
  if (x < 0) return { d: Math.min(r.length, -x), dir: 1 };
  return { d: x, dir };
}

const angleDiff = (a: number, b: number) => Math.abs(((b - a + 540) % 360) - 180);

/** Sharpest heading change (degrees) within the next `ahead` metres; a dead end counts as a U-turn. */
export function upcomingTurn(r: RoutePath, d: number, dir: 1 | -1, ahead = 60) {
  const h0 = headingAt(r, d, dir, 20);
  let max = 0;
  for (let k = 20; k <= ahead; k += 20) {
    const at = d + dir * k;
    if (!r.loop && (at < 0 || at > r.length)) return 180;
    max = Math.max(max, angleDiff(h0, headingAt(r, at, dir, 20)));
  }
  return max;
}

/** Cruise speed for a road class: highways 90–130, arterials 60–85, city 40–60 km/h. */
export function cruiseSpeed(limit: number, cruise: number) {
  if (limit >= 100) return 90 + 40 * cruise;
  if (limit >= 70) return 60 + 25 * cruise;
  return 40 + 20 * cruise;
}

/** Inverse of `cruiseSpeed`: the temperament that cruises at `speed` on a road with `limit`. */
export function cruiseFor(limit: number, speed: number) {
  if (limit >= 100) return clamp((speed - 90) / 40, 0, 1);
  if (limit >= 70) return clamp((speed - 60) / 25, 0, 1);
  return clamp((speed - 40) / 20, 0, 1);
}

const MAX_ACCEL_KMH_S = 8;

/** Next speed: road-class cruise, slowed to ~30% ahead of sharp corners, eased at ≤ 8 km/h per second. */
export function nextSpeed(r: RoutePath, d: number, dir: 1 | -1, speed: number, cruise: number, dtSec: number, noise: number) {
  const target0 = cruiseSpeed(waypointAt(r, d).limit, cruise);
  const turn = upcomingTurn(r, d, dir, Math.max(60, (speed / 3.6) * 4));
  const factor = turn <= 25 ? 1 : turn >= 75 ? 0.3 : 1 - (0.7 * (turn - 25)) / 50;
  const target = target0 * factor;
  const step = MAX_ACCEL_KMH_S * dtSec;
  return Math.max(0, speed + clamp((target - speed) * Math.min(1, 0.6 * dtSec), -step, step) + noise);
}

/** Smoothly rotate `current` toward the road's look-ahead bearing (handles 359° → 1° wrap). */
export function smoothHeading(r: RoutePath, d: number, dir: 1 | -1, current: number, dtSec: number) {
  return (lerpAngle(current, headingAt(r, d, dir), Math.min(1, 2 * dtSec)) + 360) % 360;
}

/** Road geometry between two distances (either order), [lng, lat], following the curve. Distances must not wrap. */
export function slice(r: RoutePath, from: number, to: number): [number, number][] {
  const a = clamp(Math.min(from, to), 0, r.length);
  const b = clamp(Math.max(from, to), 0, r.length);
  const i = floorIndex(r.cum, a);
  const j = floorIndex(r.cum, b);
  const pa = pointAt(r, a);
  const pb = pointAt(r, b === r.length && r.loop ? b - 1e-6 : b);
  const out: [number, number][] = [[pa.lng, pa.lat], ...r.coords.slice(i + 1, j + 1), [pb.lng, pb.lat]];
  return from <= to ? out : out.reverse();
}

/** The `metres` of road the vehicle just drove, oldest first, as [lat, lng] — wraps around loops. */
export function trailBehind(r: RoutePath, d: number, dir: 1 | -1, metres: number): [number, number][] {
  const start = d - dir * metres;
  let path: [number, number][];
  if (!r.loop || (start >= 0 && start <= r.length)) path = slice(r, clamp(start, 0, r.length), d);
  else if (start < 0) path = [...slice(r, r.length + start, r.length), ...slice(r, 0, d)];
  else path = [...slice(r, start - r.length, 0), ...slice(r, r.length, d)];
  return path.map(([lng, lat]) => [lat, lng]);
}

/** Unwrap `to` relative to `from` on loops so interpolation takes the short way across the seam. */
export function unwrap(r: RoutePath, from: number, to: number) {
  if (!r.loop) return to;
  if (to - from > r.length / 2) return to - r.length;
  if (from - to > r.length / 2) return to + r.length;
  return to;
}
