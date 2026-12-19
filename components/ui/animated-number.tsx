"use client";

import { memo, useEffect, useRef } from "react";
import { animate, useInView, useReducedMotion } from "framer-motion";
import { formatNumber } from "@/lib/formatters";
import { cn } from "@/lib/utils";

interface Props {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  format?: (v: number) => string;
}

/** Spring-tweened number. Counts up from 0 on first view, then tweens between values. */
export const AnimatedNumber = memo(function AnimatedNumber({ value, decimals = 0, prefix = "", suffix = "", className, format }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const current = useRef(0);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const fmt = format ?? ((v: number) => formatNumber(v, decimals));

  useEffect(() => {
    if (!ref.current || !inView) return;
    const el = ref.current;
    if (reduce) {
      el.textContent = `${prefix}${fmt(value)}${suffix}`;
      current.current = value;
      return;
    }
    const controls = animate(current.current, value, {
      type: "spring",
      stiffness: 70,
      damping: 20,
      restDelta: 0.01,
      onUpdate: (v) => {
        current.current = v;
        el.textContent = `${prefix}${fmt(v)}${suffix}`;
      },
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, inView, reduce, prefix, suffix, decimals]);

  return (
    <span ref={ref} className={cn("num", className)}>
      {prefix}
      {fmt(0)}
      {suffix}
    </span>
  );
});
