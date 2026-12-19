"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Pause, Play, X } from "lucide-react";
import { usePlayback, pointAt } from "@/stores/playback-store";
import { fmtTime } from "@/lib/formatters";
import { Segmented } from "@/components/ui/primitives";

/** Full trip replays in ~24s at 1x, ~6s at 4x. */
const BASE_MS = 24_000;

export function PlaybackBar() {
  const trip = usePlayback((s) => s.trip);
  const progress = usePlayback((s) => s.progress);
  const playing = usePlayback((s) => s.playing);
  const rate = usePlayback((s) => s.rate);
  const { setProgress, setPlaying, setRate, select } = usePlayback.getState();

  useEffect(() => {
    if (!playing || !trip) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = now - last;
      last = now;
      const s = usePlayback.getState();
      const next = s.progress + (dt / BASE_MS) * s.rate;
      if (next >= 1) {
        setProgress(1);
        setPlaying(false);
        return;
      }
      setProgress(next);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, trip, setProgress, setPlaying]);

  const pt = trip ? pointAt(trip, progress) : null;

  return (
    <AnimatePresence>
      {trip && pt && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ type: "spring", stiffness: 360, damping: 32 }}
          className="glass pointer-events-auto flex w-full items-center gap-3 rounded-xl !bg-surface/90 p-3"
          role="group"
          aria-label="Trip playback"
        >
          <button
            onClick={() => {
              if (progress >= 1) setProgress(0);
              setPlaying(!playing);
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal/15 text-teal hover:bg-teal/25"
            aria-label={playing ? "Pause playback" : "Play trip"}
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="num font-mono text-foreground">{fmtTime(pt.t)}</span>
              <span className="num font-mono text-teal">{Math.round(pt.speed)} km/h</span>
            </div>
            <input
              type="range"
              min={0}
              max={1000}
              value={Math.round(progress * 1000)}
              onChange={(e) => {
                setPlaying(false);
                setProgress(Number(e.target.value) / 1000);
              }}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-line/10 accent-[rgb(var(--teal))]"
              aria-label="Playback position"
            />
          </div>
          <Segmented<"1" | "4"> id="pb-rate" value={`${rate}` as "1" | "4"} onChange={(v) => setRate(Number(v) as 1 | 4)} options={[{ value: "1", label: "1x" }, { value: "4", label: "4x" }]} />
          <button onClick={() => select(null)} className="rounded-md p-1.5 text-muted hover:bg-line/5 hover:text-foreground" aria-label="Close trip">
            <X className="h-4 w-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
