"use client";

import { forwardRef, useCallback } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { cn } from "@/lib/utils";

interface GlowCardProps extends HTMLMotionProps<"div"> {
  glow?: "gold" | "crimson" | "teal";
  lift?: boolean;
}

const glowVar = { gold: "var(--gold)", crimson: "var(--crimson)", teal: "var(--teal)" };

/** Glass card with a cursor-tracking border glow and a soft hover lift. */
export const GlowCard = forwardRef<HTMLDivElement, GlowCardProps>(function GlowCard(
  { className, children, glow = "gold", lift = true, onMouseMove, style, ...props },
  ref,
) {
  const handleMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const r = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
      e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
      onMouseMove?.(e);
    },
    [onMouseMove],
  );

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMove}
      whileHover={lift ? { y: -2, transition: { type: "spring", stiffness: 400, damping: 30 } } : undefined}
      style={{ ...style, ["--glow-c" as string]: glowVar[glow] }}
      className={cn("glass group/card rounded-2xl", className)}
      {...props}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/card:opacity-100"
        style={{
          padding: 1,
          background: "radial-gradient(260px circle at var(--mx, 50%) var(--my, 50%), rgb(var(--glow-c) / 0.55), transparent 65%)",
          WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/card:opacity-100"
        style={{ background: "radial-gradient(400px circle at var(--mx, 50%) var(--my, 50%), rgb(var(--glow-c) / 0.05), transparent 60%)" }}
      />
      {children as React.ReactNode}
    </motion.div>
  );
});
