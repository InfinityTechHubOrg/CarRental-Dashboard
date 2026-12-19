"use client";

import { memo, useEffect, useRef, useState } from "react";
import { lngLatToTile } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { TONES, type MarkerTone } from "./car-marker";

const TILE = 256;

/** No-WebGL fallback: 3x3 OpenStreetMap raster tiles centred on the point. */
export const RasterFallback = memo(function RasterFallback({
  lat,
  lng,
  heading = 0,
  zoom = 15,
  tone = "gold",
  className,
}: {
  lat: number;
  lng: number;
  heading?: number;
  zoom?: number;
  tone?: MarkerTone;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 200, h: 120 });

  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e!.contentRect.width, h: e!.contentRect.height }));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);

  const z = Math.round(zoom);
  const { x, y } = lngLatToTile(lat, lng, z);
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  const ox = size.w / 2 - (TILE + (x - tx) * TILE);
  const oy = size.h / 2 - (TILE + (y - ty) * TILE);
  const c = TONES[tone].accent;

  return (
    <div ref={ref} className={cn("relative overflow-hidden bg-surface-2", className)}>
      <div className="absolute dark:brightness-[0.6] dark:contrast-[1.1] dark:invert dark:hue-rotate-180" style={{ transform: `translate3d(${ox}px, ${oy}px, 0)`, width: TILE * 3, height: TILE * 3 }}>
        {[-1, 0, 1].flatMap((dy) =>
          [-1, 0, 1].map((dx) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={`${z}-${tx + dx}-${ty + dy}`}
              src={`https://tile.openstreetmap.org/${z}/${tx + dx}/${ty + dy}.png`}
              alt=""
              draggable={false}
              loading="lazy"
              className="absolute select-none"
              style={{ left: (dx + 1) * TILE, top: (dy + 1) * TILE, width: TILE, height: TILE }}
            />
          )),
        )}
      </div>
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <span className="absolute -inset-3 animate-pulse-ring rounded-full" style={{ background: TONES[tone].ring }} />
        <span className="relative block h-3 w-3 rounded-full border-2 border-white" style={{ background: c, boxShadow: `0 0 12px ${c}` }} />
        <span className="absolute left-1/2 top-1/2 h-0 w-0" style={{ transform: `translate(-50%,-50%) rotate(${heading}deg) translateY(-11px)` }}>
          <span className="block h-0 w-0 -translate-x-1/2 border-x-[4px] border-b-[6px] border-x-transparent" style={{ borderBottomColor: c }} />
        </span>
      </div>
      <p className="absolute bottom-0 end-0 bg-surface/70 px-1.5 py-0.5 text-[9px] text-subtle backdrop-blur">
        © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="text-muted">OpenStreetMap</a> contributors
      </p>
    </div>
  );
});
