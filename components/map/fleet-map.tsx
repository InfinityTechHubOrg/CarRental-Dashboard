"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Map, { AttributionControl, Layer, Source, type MapRef } from "react-map-gl/maplibre";
import type { StyleSpecification } from "maplibre-gl";
import type { Feature, LineString } from "geojson";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { CarMarker, type MarkerTone } from "./car-marker";
import { ATTRIBUTION, MAP_FLAGS, applyDarkTheme, hasWebGL, loadStyle, workerUrl, type MapVariant } from "./map-style";
import { RasterFallback } from "./raster-fallback";

export interface FleetMapVehicle {
  id: string;
  lat: number;
  lng: number;
  heading: number;
  tone?: MarkerTone;
}

export interface FleetMapProps {
  vehicles?: FleetMapVehicle[];
  /** [lat, lng] points, oldest first. Rendered as a gold line fading with age. Source id: `ff-trail`. */
  trail?: [number, number][];
  /** Keep the view centred on the first vehicle as it moves. */
  follow?: boolean;
  interactive?: boolean;
  pitch?: number;
  zoom?: number;
  theme?: "auto" | "light" | "dark";
  variant?: MapVariant;
  buildings3d?: boolean;
  /** Initial centre; defaults to the first vehicle. */
  center?: { lat: number; lng: number };
  markerSize?: "sm" | "md";
  /** Wait this long (ms) before creating the map, e.g. until a page transition has settled. */
  mountDelay?: number;
  mapRef?: React.Ref<MapRef>;
  onDragStart?: () => void;
  /** Rendered instead of the default raster fallback when WebGL is unavailable. */
  fallback?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

export const EMPTY_LINE: Feature<LineString> = { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [] } };

export const lineFeature = (latLngs: [number, number][]): Feature<LineString> => ({
  type: "Feature",
  properties: {},
  geometry: { type: "LineString", coordinates: latLngs.map(([lat, lng]) => [lng, lat]) },
});

function useStyle(variant: MapVariant, dark: boolean, buildings3d: boolean) {
  const [state, setState] = useState<{ key: string; style?: StyleSpecification; failed?: boolean }>({ key: "" });
  const key = `${variant}|${dark}|${buildings3d}`;
  useEffect(() => {
    let alive = true;
    loadStyle(variant, dark, buildings3d).then(
      (style) => alive && setState({ key, style }),
      () => alive && setState({ key, failed: true }),
    );
    return () => {
      alive = false;
    };
  }, [variant, dark, buildings3d, key]);
  return state.key === key ? state : { key, style: undefined, failed: false };
}

/** MapLibre + OpenFreeMap vector map (no API key). Must be loaded with `next/dynamic` and `ssr: false`. */
export default function FleetMap({
  vehicles = [],
  trail,
  follow = false,
  interactive = true,
  pitch = 0,
  zoom = 15,
  theme = "auto",
  variant = "positron",
  buildings3d = false,
  center,
  markerSize = "md",
  mountDelay = 0,
  mapRef,
  onDragStart,
  fallback,
  className,
  children,
}: FleetMapProps) {
  const { resolvedTheme } = useTheme();
  const dark = theme === "auto" ? resolvedTheme !== "light" : theme === "dark";
  const [webgl] = useState(hasWebGL);
  const [glFailed, setGlFailed] = useState(false);
  const mapKey = `${variant}-${dark}`;
  const [loadedKey, setLoadedKey] = useState("");
  const loaded = loadedKey === mapKey;
  const { style, failed } = useStyle(variant, dark, buildings3d);
  const innerRef = useRef<MapRef | null>(null);
  const first = vehicles[0];
  const start = useRef(center ?? (first ? { lat: first.lat, lng: first.lng } : { lat: 25.2, lng: 55.27 }));
  const trailData = useMemo(() => (trail && MAP_FLAGS.trail ? lineFeature(trail) : null), [trail]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(mountDelay <= 0);

  useEffect(() => {
    if (mountDelay <= 0) return;
    const id = setTimeout(() => setMounted(true), mountDelay);
    return () => clearTimeout(id);
  }, [mountDelay]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => innerRef.current?.resize());
    ro.observe(el);
    return () => ro.disconnect();
  }, [mounted]);

  const handleLoad = () => {
    const map = innerRef.current;
    if (map) {
      map.resize();
      setTimeout(() => innerRef.current?.resize(), 500);
      if (dark && MAP_FLAGS.recolor) {
        try {
          applyDarkTheme(map.getMap());
        } catch (e) {
          console.error("MAP recolor failed", e);
        }
      }
    }
    setLoadedKey(mapKey);
  };

  useEffect(() => {
    const map = innerRef.current;
    if (!follow || !loaded || !map || !first) return;
    if (interactive) map.easeTo({ center: [first.lng, first.lat], duration: 900 });
    else map.jumpTo({ center: [first.lng, first.lat] });
  }, [follow, loaded, interactive, first?.lat, first?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const setRefs = (m: MapRef | null) => {
    innerRef.current = m;
    if (typeof mapRef === "function") mapRef(m);
    else if (mapRef) (mapRef as React.MutableRefObject<MapRef | null>).current = m;
  };

  if (!webgl || failed || glFailed) {
    return (
      fallback ?? (
        <RasterFallback lat={first?.lat ?? start.current.lat} lng={first?.lng ?? start.current.lng} heading={first?.heading} tone={first?.tone} zoom={zoom} className={cn("h-full w-full", className)} />
      )
    );
  }

  return (
    <div ref={wrapRef} className={cn("relative bg-surface-2", className)}>
      {(!style || !mounted || !loaded) && <div className="absolute inset-0 animate-pulse bg-line/[0.04]" aria-hidden />}
      {style && mounted && (
        <Map
          key={mapKey}
          ref={setRefs}
          mapStyle={style}
          workerUrl={workerUrl()}
          initialViewState={{ latitude: start.current.lat, longitude: start.current.lng, zoom, pitch, bearing: 0 }}
          interactive={interactive}
          attributionControl={false}
          maxPitch={70}
          dragRotate={interactive}
          onLoad={handleLoad}
          onError={(e) => {
            console.error("MAP ERROR", e.error);
            if (/webgl/i.test(String(e.error?.message))) setGlFailed(true);
          }}
          onDragStart={onDragStart}
          style={{ position: "absolute", inset: 0, opacity: loaded ? 1 : 0, transition: "opacity .4s ease" }}
        >
          <AttributionControl compact position="bottom-right" customAttribution={ATTRIBUTION} />
          {trailData && (
            <Source id="ff-trail" type="geojson" lineMetrics data={trailData}>
              <Layer
                id="ff-trail-line"
                type="line"
                layout={{ "line-cap": "round", "line-join": "round" }}
                paint={{
                  "line-width": 3.5,
                  "line-gradient": ["interpolate", ["linear"], ["line-progress"], 0, "rgba(201,166,107,0)", 0.6, "rgba(201,166,107,0.55)", 1, "rgba(201,166,107,0.95)"],
                }}
              />
            </Source>
          )}
          {vehicles.map((v) => (
            <CarMarker key={v.id} lat={v.lat} lng={v.lng} heading={v.heading} tone={v.tone} size={markerSize} />
          ))}
          {loaded && children}
        </Map>
      )}
    </div>
  );
}
