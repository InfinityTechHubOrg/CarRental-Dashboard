"use client";

import { forwardRef, memo } from "react";
import { Marker } from "react-map-gl/maplibre";
import type { Marker as MarkerInstance } from "maplibre-gl";

export type MarkerTone = "gold" | "teal" | "crimson";

export const TONES: Record<MarkerTone, { accent: string; ring: string }> = {
  gold: { accent: "#C9A66B", ring: "rgba(201,166,107,.32)" },
  teal: { accent: "#2DD4BF", ring: "rgba(45,212,191,.28)" },
  crimson: { accent: "#CD5258", ring: "rgba(205,82,88,.35)" },
};

interface Props {
  lat: number;
  lng: number;
  heading: number;
  /** ring / glow colour */
  tone?: MarkerTone;
  /** car body colour */
  body?: string;
  size?: "sm" | "md";
  opacity?: number;
}

/** Top-down car with a pulsing ring. Rotation is map-aligned, so it keeps pointing along the road when the map rotates or pitches. */
export const CarMarker = memo(
  forwardRef<MarkerInstance, Props>(function CarMarker({ lat, lng, heading, tone = "teal", body = TONES.gold.accent, size = "md", opacity = 1 }, ref) {
    const s = size === "sm" ? 0.72 : 1;
    const ring = TONES[tone].ring;
    return (
      <Marker ref={ref} longitude={lng} latitude={lat} rotation={heading} rotationAlignment="map" pitchAlignment="map" anchor="center">
        <div className="relative flex items-center justify-center transition-opacity duration-300" style={{ width: 64 * s, height: 64 * s, opacity }}>
          <span className="absolute animate-pulse-ring rounded-full" style={{ width: 44 * s, height: 44 * s, background: ring }} />
          <span className="absolute rounded-full" style={{ width: 44 * s, height: 44 * s, border: `1px solid ${ring}` }} />
          <svg viewBox="0 0 24 40" width={22 * s} height={36 * s} style={{ filter: "drop-shadow(0 2px 4px rgba(0,0,0,.6))" }} aria-hidden>
            <rect x="3" y="2" width="18" height="36" rx="7" fill={body} stroke="rgba(0,0,0,.55)" strokeWidth="1" />
            <path d="M6 12 Q12 8 18 12 L17 17 H7 Z" fill="rgba(10,12,16,.82)" />
            <path d="M7 28 H17 L18 32 Q12 34.5 6 32 Z" fill="rgba(10,12,16,.7)" />
            <rect x="5.5" y="17.5" width="13" height="10" rx="2" fill="rgba(255,255,255,.12)" />
            <circle cx="6.5" cy="4.5" r="1.2" fill="#FFF7D6" />
            <circle cx="17.5" cy="4.5" r="1.2" fill="#FFF7D6" />
            <rect x="9" y="36" width="6" height="1.6" rx="0.8" fill={TONES[tone].accent} />
          </svg>
        </div>
      </Marker>
    );
  }),
);
