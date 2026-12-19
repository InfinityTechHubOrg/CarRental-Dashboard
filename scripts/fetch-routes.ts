/**
 * Build-time only: snaps each route in lib/mock/route-defs.ts to real roads via the public OSRM demo
 * server and writes lib/mock/routes/<id>.json. The app imports the JSON and never calls OSRM at runtime.
 *
 *   npm run fetch-routes
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { haversine } from "../lib/geo.ts";
import { ROUTE_DEFS } from "../lib/mock/route-defs.ts";

const OSRM = "https://router.project-osrm.org/route/v1/driving";
const DELAY_MS = 1200;
const RETRIES = 2;
const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), "../lib/mock/routes");

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const round = (n: number) => Math.round(n * 1e5) / 1e5;

interface OsrmResponse {
  code: string;
  message?: string;
  routes?: { distance: number; geometry: { coordinates: [number, number][] } }[];
}

/** Metres along `coords` of each waypoint, matched to the nearest vertex at or after the previous match. */
function waypointDistances(coords: [number, number][], points: { lat: number; lng: number }[]) {
  const cum = [0];
  for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1]! + haversine(coords[i - 1]![1], coords[i - 1]![0], coords[i]![1], coords[i]![0]));
  let from = 0;
  return points.map((p, k) => {
    if (k === 0) return 0;
    let best = from;
    let bestD = Infinity;
    for (let i = from; i < coords.length; i++) {
      const d = haversine(p.lat, p.lng, coords[i]![1], coords[i]![0]);
      if (d < bestD) [best, bestD] = [i, d];
    }
    from = best;
    return Math.round(cum[best]!);
  });
}

async function fetchRoute(points: { lat: number; lng: number }[]) {
  const path = points.map((p) => `${p.lng},${p.lat}`).join(";");
  const url = `${OSRM}/${path}?overview=full&geometries=geojson&steps=false`;
  let lastError: unknown;
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    if (attempt > 0) await sleep(DELAY_MS * (attempt + 1));
    try {
      const res = await fetch(url, { headers: { "User-Agent": "falcon-fleet-demo/route-fetch" } });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
      const body = (await res.json()) as OsrmResponse;
      const route = body.routes?.[0];
      if (body.code !== "Ok" || !route) throw new Error(`OSRM ${body.code}: ${body.message ?? "no route"}`);
      return route;
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const failed: string[] = [];
  for (const [i, def] of ROUTE_DEFS.entries()) {
    if (i > 0) await sleep(DELAY_MS);
    const via = (def.via ?? def.points.map((_, k) => k)).map((k) => def.points[k]!);
    try {
      const route = await fetchRoute(def.loop ? [...via, via[0]!] : via);
      const coordinates = route.geometry.coordinates.map(([lng, lat]) => [round(lng), round(lat)] as [number, number]);
      const json = { name: def.name, coordinates, distanceMeters: Math.round(route.distance), waypointDistances: waypointDistances(coordinates, def.points) };
      await writeFile(join(OUT_DIR, `${def.id}.json`), JSON.stringify(json) + "\n");
      console.log(`✓ ${def.id.padEnd(28)} ${String(coordinates.length).padStart(5)} pts  ${(route.distance / 1000).toFixed(1)} km`);
    } catch (e) {
      failed.push(def.id);
      console.error(`✗ ${def.id}: failed after ${RETRIES + 1} attempts — ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (failed.length) {
    console.error(`\n${failed.length} route(s) failed: ${failed.join(", ")}. Existing JSON for them was left untouched.`);
    process.exit(1);
  }
}

main();
