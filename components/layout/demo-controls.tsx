"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, FlaskConical, Pause, Play, ReceiptText, RotateCcw, TimerOff } from "lucide-react";
import { useFleet, type SimSpeed } from "@/stores/fleet-store";
import { useUi } from "@/stores/ui-store";
import { Segmented } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";

export function DemoControls() {
  const open = useUi((s) => s.demoOpen);
  const setOpen = useUi((s) => s.setDemoOpen);
  const speed = useFleet((s) => s.speed);
  const paused = useFleet((s) => s.paused);
  const countdown = useFleet((s) => Math.max(0, Math.ceil(s.fineCountdown)));
  const { setSpeed, togglePause, forceFine, forceOverdueIdle, reset } = useFleet.getState();

  return (
    <div className="fixed bottom-[88px] end-3 z-40 md:bottom-5 md:end-5">
      <AnimatePresence mode="popLayout" initial={false}>
        {open ? (
          <motion.div
            key="panel"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="glass w-[280px] origin-bottom-right rounded-2xl !bg-surface/95 p-4"
            role="region"
            aria-label="Demo controls"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-gold" />
                <p className="font-display text-[13px] font-semibold">Demo controls</p>
              </div>
              <button onClick={() => setOpen(false)} className="rounded-md p-1 text-muted hover:bg-line/5 hover:text-foreground" aria-label="Collapse demo controls">
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>

            <p className="eyebrow mb-2">Simulation speed</p>
            <div className="mb-4 flex items-center gap-2">
              <Segmented<`${SimSpeed}`>
                id="sim-speed"
                value={`${speed}`}
                onChange={(v) => setSpeed(Number(v) as SimSpeed)}
                options={[{ value: "1", label: "1x" }, { value: "5", label: "5x" }, { value: "20", label: "20x" }]}
                className="flex-1 [&>button]:flex-1"
                size="md"
              />
              <Button size="icon" variant="outline" onClick={togglePause} aria-label={paused ? "Resume simulation" : "Pause simulation"}>
                {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </Button>
            </div>

            <div className="space-y-2">
              <Button variant="outline" size="sm" className="w-full justify-start" onClick={forceFine}>
                <ReceiptText className="h-3.5 w-3.5 text-amber" /> Force a new fine
                <span className="num ms-auto font-mono text-[10.5px] text-subtle">auto in {countdown}s</span>
              </Button>
              <Button variant="outline" size="sm" className="w-full justify-start" onClick={forceOverdueIdle}>
                <TimerOff className="h-3.5 w-3.5 text-crimson" /> Force overdue + idle
              </Button>
              <Button variant="ghost" size="sm" className="w-full justify-start" onClick={reset}>
                <RotateCcw className="h-3.5 w-3.5" /> Reset demo
              </Button>
            </div>
            <p className="mt-3 text-[10.5px] leading-snug text-subtle">All data is mock. Telematics commands are simulated.</p>
          </motion.div>
        ) : (
          <motion.button
            key="pill"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => setOpen(true)}
            className="glass flex h-10 items-center gap-2 rounded-full !bg-surface/90 px-4 text-[12.5px] font-medium"
            aria-label="Open demo controls"
          >
            <FlaskConical className="h-3.5 w-3.5 text-gold" />
            Demo
            <span className="num rounded bg-line/[0.06] px-1.5 font-mono text-[10.5px] text-muted">{paused ? "paused" : `${speed}x`}</span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
