import type { Map as MapLibreMap, StyleSpecification } from "maplibre-gl";
import { withBase } from "@/lib/assetPath";

export type MapVariant = "positron" | "liberty";

/** Feature switches for isolating map rendering problems. */
export const MAP_FLAGS = {
  recolor: true,
  buildings3d: true,
  trail: true,
  follow: true,
};

/** Absolute URL of the worker copied to /public (MapLibre v6 can't find it on its own under webpack). */
export const workerUrl = () => `${window.location.origin}${withBase("/maplibre-gl-worker.mjs")}`;

export const STYLE_URLS: Record<MapVariant, string> = {
  positron: "https://tiles.openfreemap.org/styles/positron",
  liberty: "https://tiles.openfreemap.org/styles/liberty",
};

export const ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

const DARK = {
  background: "#0B0D10",
  land: "#0f1216",
  park: "#11161a",
  water: "#10161c",
  road: "#2a2f36",
  roadMajor: "#343a42",
  casing: "#15181c",
  boundary: "#3a3f46",
  building: "#1a1f25",
  label: "#8b929a",
};

type AnyLayer = StyleSpecification["layers"][number] & { "source-layer"?: string };

/** Recolour the loaded style for the dark theme. Every call is guarded so one bad layer can't break the map. */
export function applyDarkTheme(map: MapLibreMap) {
  const layers = (map.getStyle()?.layers ?? []) as AnyLayer[];
  const set = (id: string, prop: string, value: unknown) => {
    if (!map.getLayer(id)) return;
    try {
      (map as unknown as { setPaintProperty(l: string, p: string, v: unknown): void }).setPaintProperty(id, prop, value);
    } catch (e) {
      console.warn("MAP recolor skipped", id, prop, e);
    }
  };
  for (const layer of layers) {
    if (layer.id.startsWith("ff-")) continue;
    const key = `${layer.id} ${layer["source-layer"] ?? ""}`.toLowerCase();
    const has = (...k: string[]) => k.some((x) => key.includes(x));
    switch (layer.type) {
      case "background":
        set(layer.id, "background-pattern", undefined);
        set(layer.id, "background-color", DARK.background);
        break;
      case "fill":
        set(layer.id, "fill-pattern", undefined);
        set(layer.id, "fill-color", has("water", "ocean") ? DARK.water : has("building") ? DARK.building : has("park", "wood", "grass", "forest", "landcover") ? DARK.park : DARK.land);
        set(layer.id, "fill-outline-color", "rgba(0,0,0,0)");
        break;
      case "fill-extrusion":
        set(layer.id, "fill-extrusion-color", DARK.building);
        break;
      case "line":
        set(layer.id, "line-pattern", undefined);
        set(
          layer.id,
          "line-color",
          has("water", "river", "stream", "canal") ? DARK.water : has("boundary", "admin") ? DARK.boundary : has("casing") ? DARK.casing : has("motorway", "trunk", "primary") ? DARK.roadMajor : DARK.road,
        );
        break;
      case "symbol":
        set(layer.id, "text-color", DARK.label);
        set(layer.id, "text-halo-color", DARK.background);
        set(layer.id, "icon-opacity", 0.55);
        break;
    }
  }
}

/** Ensure a 3D building layer exists (OpenFreeMap liberty usually ships one; add it if not). */
function ensureBuildings3d(style: StyleSpecification, dark: boolean) {
  if (style.layers.some((l) => l.type === "fill-extrusion")) return;
  const source = Object.keys(style.sources).find((k) => style.sources[k]!.type === "vector");
  if (!source) return;
  const firstSymbol = style.layers.findIndex((l) => l.type === "symbol");
  style.layers.splice(firstSymbol < 0 ? style.layers.length : firstSymbol, 0, {
    id: "ff-buildings-3d",
    type: "fill-extrusion",
    source,
    "source-layer": "building",
    minzoom: 14,
    paint: {
      "fill-extrusion-color": dark ? DARK.building : "#d9d6cf",
      "fill-extrusion-height": ["coalesce", ["get", "render_height"], 8],
      "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
      "fill-extrusion-opacity": 0.85,
    },
  });
}

const raw = new Map<MapVariant, Promise<StyleSpecification>>();
const built = new Map<string, Promise<StyleSpecification>>();

export function loadStyle(variant: MapVariant, dark: boolean, buildings3d: boolean): Promise<StyleSpecification> {
  buildings3d = buildings3d && MAP_FLAGS.buildings3d;
  const key = `${variant}|${dark}|${buildings3d}`;
  let p = built.get(key);
  if (!p) {
    let base = raw.get(variant);
    if (!base) {
      base = fetch(STYLE_URLS[variant]).then((r) => {
        if (!r.ok) throw new Error(`Style ${variant} failed: ${r.status}`);
        return r.json() as Promise<StyleSpecification>;
      });
      base.catch(() => raw.delete(variant));
      raw.set(variant, base);
    }
    p = base.then((b) => {
      const style = structuredClone(b);
      if (buildings3d) ensureBuildings3d(style, dark);
      return style;
    });
    p.catch(() => built.delete(key));
    built.set(key, p);
  }
  return p;
}

let webgl: boolean | null = null;
export function hasWebGL() {
  if (webgl !== null) return webgl;
  try {
    const c = document.createElement("canvas");
    webgl = !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    webgl = false;
  }
  return webgl;
}
