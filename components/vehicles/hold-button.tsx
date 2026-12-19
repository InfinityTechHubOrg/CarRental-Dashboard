"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface Props {
  durationMs?: number;
  onComplete: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  className?: string;
  instantLabel?: React.ReactNode;
  /** When true a single click confirms (e.g. the plate was typed). */
  instant?: boolean;
}

/** Press-and-hold to confirm. Works with pointer and keyboard (Space / Enter). */
export function HoldButton({ durationMs = 2000, onComplete, disabled, children, className, instant, instantLabel }: Props) {
  const [progress, setProgress] = useState(0);
  const raf = useRef<number>();
  const start = useRef(0);
  const done = useRef(false);

  const begin = () => {
    if (disabled || instant) return;
    done.current = false;
    start.current = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - start.current) / durationMs);
      setProgress(p);
      if (p >= 1) {
        done.current = true;
        onComplete();
        return;
      }
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };

  const cancel = () => {
    if (raf.current) cancelAnimationFrame(raf.current);
    if (!done.current) setProgress(0);
  };

  return (
    <motion.button
      type="button"
      disabled={disabled}
      whileTap={{ scale: 0.97 }}
      onClick={() => instant && !disabled && onComplete()}
      onPointerDown={begin}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          if (instant) onComplete();
          else begin();
        }
      }}
      onKeyUp={(e) => (e.key === " " || e.key === "Enter") && cancel()}
      className={cn(
        "relative h-12 w-full overflow-hidden rounded-lg bg-crimson/15 font-medium text-white ring-1 ring-crimson/40 transition-opacity disabled:cursor-not-allowed disabled:opacity-40",
        instant && "bg-crimson",
        className,
      )}
      aria-label={instant ? undefined : "Press and hold for 2 seconds to confirm"}
    >
      <span className="absolute inset-y-0 start-0 bg-crimson" style={{ width: `${progress * 100}%` }} />
      <span className="relative z-10 inline-flex items-center gap-2 text-[14px]">{instant ? instantLabel ?? children : children}</span>
    </motion.button>
  );
}
