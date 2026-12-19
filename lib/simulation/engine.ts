import { SIM_CONFIG } from "@/lib/config";
import { ROUTES } from "@/lib/mock/routes";
import type { Rng } from "@/lib/random";
import type { Telemetry, Vehicle } from "@/types";
import { advance, nextSpeed, pointAt, smoothHeading, waypointIndexAt } from "./routeFollower";

export interface StepResult {
  vehicle: Vehicle;
  salikGate?: string;
  borderAlert?: boolean;
}

/** Advance one vehicle by dtSec of simulated time. Returns the same object when nothing changed. */
export function stepVehicle(v: Vehicle, dtSec: number, now: number, rng: Rng): StepResult {
  const t = v.telemetry;

  if (v.status !== "rented" && v.status !== "immobilised") return { vehicle: v };

  // Immobilised or parked: stationary, engine off, idle accrues.
  if (t.immobilised || t.parked) {
    return {
      vehicle: {
        ...v,
        telemetry: { ...t, speed: 0, ignition: false, idleSeconds: t.idleSeconds + dtSec, idleToday: t.idleToday + dtSec, lastUpdate: now },
      },
    };
  }

  const route = ROUTES[t.routeId]!;
  const next: Telemetry = { ...t, lastUpdate: now };

  if (t.stopUntil > now) {
    // Stopped (traffic light, errand, coffee…): roll to a halt, then idle with distanceAlong frozen.
    next.speed = Math.max(0, t.speed - 18 * dtSec);
    if (next.speed === 0) {
      next.idleSeconds = t.idleSeconds + dtSec;
      next.idleToday = t.idleToday + dtSec;
      if (next.idleSeconds > 25) next.ignition = false;
      return { vehicle: { ...v, telemetry: next } };
    }
  } else {
    if (t.stopUntil !== 0) {
      next.stopUntil = 0;
      next.idleSeconds = 0;
      next.ignition = true;
    }

    // Random stop: on average once every ~4 sim minutes
    if (rng() < dtSec / 240) {
      next.stopUntil = now + (40 + rng() * 480) * 1000;
    }

    next.speed = nextSpeed(route, t.distanceAlong, t.direction, t.speed, t.cruise, dtSec, (rng() - 0.5) * 1.5);
    next.ignition = true;
    next.idleSeconds = 0;
  }

  const moved = advance(route, t.distanceAlong, t.direction, (next.speed / 3.6) * dtSec);
  const pos = pointAt(route, moved.d);
  const segment = waypointIndexAt(route, moved.d);
  const wp = route.points[segment]!;
  next.distanceAlong = moved.d;
  next.direction = moved.dir;
  next.lat = pos.lat;
  next.lng = pos.lng;
  next.heading = smoothHeading(route, moved.d, moved.dir, t.heading, dtSec);
  next.locationLabel = wp.road;
  next.locationLabelAr = wp.roadAr;
  next.distanceToday = t.distanceToday + (next.speed / 3600) * dtSec;
  next.maxSpeedToday = Math.max(t.maxSpeedToday, next.speed);
  next.speedSamples = t.speedSamples + 1;
  next.speedSum = t.speedSum + next.speed;

  let salikGate: string | undefined;
  let borderAlert: boolean | undefined;
  if (segment !== t.segment) {
    if (wp.salik) {
      salikGate = wp.salik;
      next.salikToday = t.salikToday + 1;
    }
    if (wp.border) {
      borderAlert = true;
      next.geofenceAlerts = t.geofenceAlerts + 1;
    }
  }
  next.segment = segment;

  return { vehicle: { ...v, telemetry: next }, salikGate, borderAlert };
}

export const isIdleOverThreshold = (v: Vehicle) =>
  v.telemetry.speed === 0 && v.telemetry.idleSeconds >= SIM_CONFIG.idleThresholdSec;
