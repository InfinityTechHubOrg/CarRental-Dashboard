"use client";

import { create } from "zustand";
import { lerpAngle } from "@/lib/utils";
import type { Trip, TripPoint } from "@/types";

interface PlaybackState {
  trip: Trip | null;
  progress: number;
  playing: boolean;
  rate: 1 | 4;
  select: (trip: Trip | null) => void;
  setProgress: (p: number) => void;
  setPlaying: (v: boolean) => void;
  setRate: (r: 1 | 4) => void;
}

export const usePlayback = create<PlaybackState>()((set) => ({
  trip: null,
  progress: 0,
  playing: false,
  rate: 1,
  select: (trip) => set({ trip, progress: 0, playing: !!trip }),
  setProgress: (progress) => set({ progress }),
  setPlaying: (playing) => set({ playing }),
  setRate: (rate) => set({ rate }),
}));

/** Position at `progress` (0..1 of trip time), interpolated between the surrounding road vertices. */
export function pointAt(trip: Trip, progress: number): TripPoint {
  const pts = trip.points;
  const time = trip.startAt + Math.min(1, Math.max(0, progress)) * (trip.endAt - trip.startAt);
  let lo = 0;
  let hi = pts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (pts[mid]!.t <= time) lo = mid;
    else hi = mid - 1;
  }
  const a = pts[lo]!;
  const b = pts[lo + 1] ?? a;
  const t = b.t > a.t ? (time - a.t) / (b.t - a.t) : 0;
  return {
    lat: a.lat + (b.lat - a.lat) * t,
    lng: a.lng + (b.lng - a.lng) * t,
    t: time,
    speed: a.speed + (b.speed - a.speed) * t,
    heading: (lerpAngle(a.heading, b.heading, t) + 360) % 360,
  };
}
