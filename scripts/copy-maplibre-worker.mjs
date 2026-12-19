// MapLibre v6 locates its worker via import.meta.url, which webpack rewrites to a file:// path.
// Serve the worker from /public instead and point MapLibre at it (see components/map/map-style.ts).
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public", { recursive: true });
copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/maplibre-gl-worker.mjs");
