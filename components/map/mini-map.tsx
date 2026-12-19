"use client";

import { memo, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";
import type { MarkerTone } from "./car-marker";

const FleetMap = dynamic(() => import("./fleet-map"), { ssr: false });

/** True while the element is on (or near) screen, so WebGL contexts only exist for visible mini-maps. */
function useInView<T extends Element>(rootMargin = "150px") {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(!!e?.isIntersecting), { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);
  return [ref, inView] as const;
}

interface Props {
  lat: number;
  lng: number;
  heading?: number;
  zoom?: number;
  tone?: MarkerTone;
  className?: string;
}

/** Non-interactive map thumbnail centred on a vehicle. */
export const MiniMap = memo(function MiniMap({ lat, lng, heading = 0, zoom = 15, tone = "gold", className }: Props) {
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className={cn("relative overflow-hidden rounded-lg bg-surface-2", className)}>
      {inView && <FleetMap vehicles={[{ id: "v", lat, lng, heading, tone }]} interactive={false} follow zoom={zoom} markerSize="sm" className="absolute inset-0" />}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/50 via-transparent to-transparent" />
    </div>
  );
});
