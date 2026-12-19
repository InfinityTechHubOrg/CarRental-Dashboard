"use client";

import { forwardRef, useRef } from "react";
import { motion, useMotionValue, useSpring, useReducedMotion, type HTMLMotionProps } from "framer-motion";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-medium transition-[background-color,border-color,color,box-shadow] duration-200 disabled:pointer-events-none disabled:opacity-40",
  {
    variants: {
      variant: {
        primary:
          "bg-gold text-[#17130C] shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_8px_24px_-12px_rgb(var(--gold)/0.7)] hover:bg-[rgb(var(--gold)/0.92)]",
        danger:
          "bg-crimson text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_8px_24px_-12px_rgb(var(--crimson)/0.8)] hover:bg-[rgb(var(--crimson)/0.9)]",
        outline: "border border-line/10 bg-surface/40 text-foreground hover:border-gold/40 hover:bg-surface/70",
        ghost: "text-muted hover:bg-line/[0.05] hover:text-foreground",
        teal: "border border-teal/30 bg-teal/10 text-teal hover:bg-teal/15",
      },
      size: {
        sm: "h-8 rounded-md px-3 text-[12.5px]",
        md: "h-10 rounded-lg px-4 text-[13.5px]",
        lg: "h-12 rounded-lg px-6 text-[14.5px]",
        icon: "h-9 w-9 rounded-lg",
      },
    },
    defaultVariants: { variant: "outline", size: "md" },
  },
);

export interface ButtonProps extends Omit<HTMLMotionProps<"button">, "children">, VariantProps<typeof buttonVariants> {
  magnetic?: boolean;
  children?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, magnetic, onMouseMove, onMouseLeave, ...props },
  ref,
) {
  const reduce = useReducedMotion();
  const local = useRef<HTMLButtonElement | null>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 260, damping: 18, mass: 0.4 });
  const y = useSpring(my, { stiffness: 260, damping: 18, mass: 0.4 });

  return (
    <motion.button
      ref={(el) => {
        local.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      whileTap={{ scale: 0.97 }}
      style={magnetic && !reduce ? { x, y } : undefined}
      onMouseMove={(e) => {
        if (magnetic && local.current) {
          const r = local.current.getBoundingClientRect();
          mx.set((e.clientX - r.left - r.width / 2) * 0.22);
          my.set((e.clientY - r.top - r.height / 2) * 0.3);
        }
        onMouseMove?.(e);
      }}
      onMouseLeave={(e) => {
        mx.set(0);
        my.set(0);
        onMouseLeave?.(e);
      }}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
});
