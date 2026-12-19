"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Layer, Source, useMap, type MapRef } from "react-map-gl/maplibre";
import { LngLatBounds, type GeoJSONSource, type Marker as MarkerInstance } from "maplibre-gl";
import type { Feature, FeatureCollection, Point } from "geojson";
import { Crosshair, LocateFixed, Minus, Plus } from "lucide-react";
import { useFleet, useVehicle } from "@/stores/fleet-store";
import { usePlayback, pointAt } from "@/stores/playback-store";
import { SIM_CONFIG } from "@/lib/config";
import { ROUTES } from "@/lib/mock/routes";
import { normalize, pointAt as routePointAt, trailBehind, unwrap } from "@/lib/simulation/routeFollower";
import { lerp, lerpAngle, cn } from "@/lib/utils";
import type { Vehicle } from "@/types";
import FleetMap, { EMPTY_LINE, lineFeature } from "./fleet-map";
import { CarMarker, TONES } from "./car-marker";
import { RasterFallback } from "./raster-fallback";
import { MAP_FLAGS } from "./map-style";

const ROUND = { "line-cap": "round", "line-join": "round" } as const;

const onRoad = (v: Vehicle | undefined) => !!v && (v.status === "rented" || v.status === "immobilised") && !!ROUTES[v.telemetry.routeId];

/** The road the vehicle just drove (not straight lines between ticks). */
function roadTrail(v: Vehicle | undefined): [number, number][] {
  if (!onRoad(v) || v!.telemetry.parked || v!.telemetry.immobilised) return [];
  const t = v!.telemetry;
  return trailBehind(ROUTES[t.routeId]!, t.distanceAlong, t.direction, SIM_CONFIG.trailMeters);
}

/** Live marker + fading trail + follow camera, driven imperatively from the store (no React re-render per tick). */
function LiveVehicleLayer({ vehicleId, follow, dim }: { vehicleId: string; follow: boolean; dim: boolean }) {
  const { current: mapRef } = useMap();
  const markerRef = useRef<MarkerInstance>(null);
  const v0 = useFleet.getState().vehicles[vehicleId];
  const t0 = v0?.telemetry;
  const pos = useRef({ lat: t0?.lat ?? 25.2, lng: t0?.lng ?? 55.27, h: t0?.heading ?? 0, d: onRoad(v0) ? t0!.distanceAlong : null as number | null });
  const followRef = useRef(follow);
  followRef.current = follow;
  const [locked, setLocked] = useState(!!t0?.immobilised);
  const [routeId, setRouteId] = useState(onRoad(v0) ? t0!.routeId : null);
  const planned = useMemo(() => {
    const route = routeId ? ROUTES[routeId] : undefined;
    return route ? { type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: route.coords } } : null;
  }, [routeId]);

  useEffect(() => {
    const map = mapRef?.getMap();
    if (!map) return;
    let from = { ...pos.current };
    let to = { ...from };
    let v = useFleet.getState().vehicles[vehicleId];
    let start = performance.now();
    let raf = 0;
    let trailAt: number | null = NaN;

    const drawTrail = () => {
      const t = v?.telemetry;
      const route = t && pos.current.d !== null ? ROUTES[t.routeId] : undefined;
      const key = route && !t!.parked && !t!.immobilised ? pos.current.d : null;
      if (key === trailAt) return;
      trailAt = key;
      const src = map.getSource("ff-trail") as GeoJSONSource | undefined;
      src?.setData(key === null ? EMPTY_LINE : lineFeature(trailBehind(route!, key, t!.direction, SIM_CONFIG.trailMeters)));
    };

    const frame = (now: number) => {
      const k = Math.min(1, (now - start) / 1000);
      const h = lerpAngle(from.h, to.h, Math.min(1, k * 1.6));
      const route = v && from.d !== null && to.d !== null ? ROUTES[v.telemetry.routeId] : undefined;
      if (route) {
        const d = normalize(route, lerp(from.d!, unwrap(route, from.d!, to.d!), k));
        pos.current = { ...routePointAt(route, d), h, d };
      } else {
        pos.current = { lat: lerp(from.lat, to.lat, k), lng: lerp(from.lng, to.lng, k), h, d: to.d };
      }
      markerRef.current?.setLngLat([pos.current.lng, pos.current.lat]).setRotation(pos.current.h);
      drawTrail();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const unsub = useFleet.subscribe((s, prev) => {
      const next = s.vehicles[vehicleId];
      if (!next || next === prev.vehicles[vehicleId]) return;
      const sameRoute = v?.telemetry.routeId === next.telemetry.routeId;
      v = next;
      from = { ...pos.current, d: sameRoute ? pos.current.d : null };
      to = { lat: v.telemetry.lat, lng: v.telemetry.lng, h: v.telemetry.heading, d: onRoad(v) ? v.telemetry.distanceAlong : null };
      start = performance.now();
      setLocked(v.telemetry.immobilised);
      setRouteId(onRoad(v) ? v.telemetry.routeId : null);
      if (MAP_FLAGS.follow && followRef.current && !map.isMoving()) map.easeTo({ center: [to.lng, to.lat], bearing: to.h, duration: 900, easing: (x) => x });
    });

    return () => {
      cancelAnimationFrame(raf);
      unsub();
    };
  }, [mapRef, vehicleId]);

  useEffect(() => {
    const t = useFleet.getState().vehicles[vehicleId]?.telemetry;
    if (MAP_FLAGS.follow && follow && t) mapRef?.easeTo({ center: [t.lng, t.lat], bearing: t.heading, duration: 900 });
  }, [follow, mapRef, vehicleId]);

  return (
    <>
      {planned && (
        <Source id="ff-route" type="geojson" data={planned}>
          <Layer
            id="ff-route-line"
            type="line"
            beforeId="ff-trail-line"
            layout={ROUND}
            paint={{ "line-color": "rgba(201,166,107,0.45)", "line-width": 2, "line-dasharray": [1.5, 2] }}
          />
        </Source>
      )}
      <CarMarker ref={markerRef} lat={pos.current.lat} lng={pos.current.lng} heading={pos.current.h} tone={locked ? "crimson" : "teal"} opacity={dim ? 0.4 : 1} />
    </>
  );
}

/** Selected trip: animated draw-in line + playback marker following the route. */
const TripLayer = memo(function TripLayer() {
  const { current: mapRef } = useMap();
  const trip = usePlayback((s) => s.trip);
  const playerRef = useRef<MarkerInstance>(null);

  const ends = useMemo<FeatureCollection<Point> | null>(() => {
    if (!trip) return null;
    const pt = (kind: string, p: { lat: number; lng: number }): Feature<Point> => ({ type: "Feature", properties: { kind }, geometry: { type: "Point", coordinates: [p.lng, p.lat] } });
    return { type: "FeatureCollection", features: [pt("start", trip.points[0]!), pt("end", trip.points[trip.points.length - 1]!)] };
  }, [trip]);

  useEffect(() => {
    const map = mapRef?.getMap();
    if (!trip || !map) return;
    const coords = trip.points.map((p) => [p.lng, p.lat] as [number, number]);
    const bounds = coords.reduce((b, c) => b.extend(c), new LngLatBounds(coords[0]!, coords[0]!));
    map.fitBounds(bounds, { padding: 70, duration: 800, pitch: 35, bearing: 0 });

    const src = () => map.getSource("ff-trip") as GeoJSONSource | undefined;
    const t0 = performance.now();
    let raf = 0;
    const draw = (now: number) => {
      const k = Math.min(1, (now - t0) / 1400);
      const eased = 1 - Math.pow(1 - k, 3);
      const n = Math.max(2, Math.ceil(coords.length * eased));
      src()?.setData({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coords.slice(0, n) } });
      if (k < 1) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    const place = (p: number) => {
      const pt = pointAt(trip, p);
      playerRef.current?.setLngLat([pt.lng, pt.lat]).setRotation(pt.heading);
    };
    place(usePlayback.getState().progress);
    const unsub = usePlayback.subscribe((s) => place(s.progress));

    return () => {
      cancelAnimationFrame(raf);
      unsub();
    };
  }, [trip, mapRef]);

  if (!trip || !ends) return null;
  const first = trip.points[0]!;
  return (
    <>
      <Source id="ff-trip" type="geojson" data={EMPTY_LINE}>
        <Layer id="ff-trip-glow" type="line" layout={ROUND} paint={{ "line-color": TONES.teal.accent, "line-width": 10, "line-opacity": 0.15, "line-blur": 3 }} />
        <Layer id="ff-trip-line" type="line" layout={ROUND} paint={{ "line-color": TONES.teal.accent, "line-width": 3.5, "line-opacity": 0.95 }} />
      </Source>
      <Source id="ff-trip-ends" type="geojson" data={ends}>
        <Layer
          id="ff-trip-ends"
          type="circle"
          paint={{
            "circle-radius": 5,
            "circle-color": ["match", ["get", "kind"], "start", TONES.teal.accent, "#0B0D10"],
            "circle-stroke-color": ["match", ["get", "kind"], "start", "#0B0D10", TONES.teal.accent],
            "circle-stroke-width": 2,
          }}
        />
      </Source>
      <CarMarker ref={playerRef} lat={first.lat} lng={first.lng} heading={first.heading} tone="teal" body={TONES.teal.accent} />
    </>
  );
});

function LiveFallback({ vehicleId }: { vehicleId: string }) {
  const t = useVehicle(vehicleId)?.telemetry;
  if (!t) return null;
  return <RasterFallback lat={t.lat} lng={t.lng} heading={t.heading} tone={t.immobilised ? "crimson" : "teal"} className="absolute inset-0" />;
}

export default function LiveMap({ vehicleId, className }: { vehicleId: string; className?: string }) {
  const mapRef = useRef<MapRef | null>(null);
  const [follow, setFollow] = useState(true);
  const trip = usePlayback((s) => s.trip);
  const initial = useRef(useFleet.getState().vehicles[vehicleId]?.telemetry);
  const center = useRef({ lat: initial.current?.lat ?? 25.2, lng: initial.current?.lng ?? 55.27 });
  const trail = useRef(roadTrail(useFleet.getState().vehicles[vehicleId]));

  useEffect(() => {
    if (trip) setFollow(false);
  }, [trip]);

  const recenter = () => {
    const t = useFleet.getState().vehicles[vehicleId]?.telemetry;
    const map = mapRef.current;
    if (map && t) map.easeTo({ center: [t.lng, t.lat], zoom: Math.max(map.getZoom(), 15), pitch: 50, bearing: t.heading, duration: 900 });
  };

  const btn = "flex h-9 w-9 items-center justify-center text-muted transition-colors hover:bg-line/[0.06] hover:text-foreground";

  return (
    <div className={cn("relative isolate overflow-hidden", className)}>
      <FleetMap
        mapRef={mapRef}
        variant="liberty"
        buildings3d
        zoom={15}
        pitch={50}
        mountDelay={450}
        center={center.current}
        trail={trail.current}
        onDragStart={() => setFollow(false)}
        fallback={<LiveFallback vehicleId={vehicleId} />}
        className="absolute inset-0"
      >
        <LiveVehicleLayer vehicleId={vehicleId} follow={follow} dim={!!trip} />
        <TripLayer />
      </FleetMap>

      <div className="absolute end-3 top-3 z-[400] flex flex-col gap-2">
        <button
          onClick={() => setFollow((f) => !f)}
          className={cn("glass flex h-9 items-center gap-2 rounded-lg px-3 text-[12px] font-medium transition-colors", follow ? "!border-teal/40 text-teal" : "text-muted hover:text-foreground")}
          aria-pressed={follow}
        >
          <LocateFixed className="h-3.5 w-3.5" /> Follow vehicle
        </button>
        <div className="glass ms-auto flex flex-col overflow-hidden rounded-lg">
          <button className={btn} onClick={() => mapRef.current?.zoomIn()} aria-label="Zoom in"><Plus className="h-4 w-4" /></button>
          <div className="h-px bg-line/[0.08]" />
          <button className={btn} onClick={() => mapRef.current?.zoomOut()} aria-label="Zoom out"><Minus className="h-4 w-4" /></button>
          <div className="h-px bg-line/[0.08]" />
          <button className={btn} onClick={recenter} aria-label="Recenter on vehicle"><Crosshair className="h-4 w-4" /></button>
        </div>
      </div>
    </div>
  );
}
