"use client";

import { memo } from "react";
import { motion } from "framer-motion";
import { cn, initials } from "@/lib/utils";
import type { DocStatus, RentalStatus, VehicleStatus } from "@/types";
import { Lock } from "lucide-react";

export function LiveDot({ className, tone = "teal" }: { className?: string; tone?: "teal" | "crimson" | "amber" | "gold" }) {
  const c = { teal: "bg-teal", crimson: "bg-crimson", amber: "bg-amber", gold: "bg-gold" }[tone];
  return (
    <span className={cn("relative inline-flex h-2 w-2", className)} aria-hidden>
      <span className={cn("absolute inset-0 rounded-full animate-pulse-ring", c)} />
      <span className={cn("relative inline-flex h-2 w-2 rounded-full", c)} />
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-lg bg-line/[0.05]", className)}>
      <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-line/[0.06] to-transparent" />
    </div>
  );
}

interface SegmentedProps<T extends string> {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode }[];
  id: string;
  className?: string;
  size?: "sm" | "md";
}

export function Segmented<T extends string>({ value, onChange, options, id, className, size = "sm" }: SegmentedProps<T>) {
  return (
    <div role="tablist" className={cn("inline-flex items-center rounded-lg border border-line/[0.08] bg-line/[0.03] p-0.5", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative rounded-md font-medium transition-colors",
              size === "sm" ? "px-2.5 py-1 text-[11.5px]" : "px-3.5 py-1.5 text-[12.5px]",
              active ? "text-foreground" : "text-muted hover:text-foreground",
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-md border border-line/10 bg-surface-2 shadow-sm"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

const vStatus: Record<VehicleStatus, { label: string; cls: string }> = {
  rented: { label: "On rental", cls: "text-teal bg-teal/10 border-teal/20" },
  available: { label: "Available", cls: "text-foreground/80 bg-line/[0.05] border-line/10" },
  maintenance: { label: "Maintenance", cls: "text-amber bg-amber/10 border-amber/20" },
  immobilised: { label: "Immobilised", cls: "text-crimson bg-crimson/10 border-crimson/25" },
};

export const VehicleStatusBadge = memo(function VehicleStatusBadge({ status, overdue }: { status: VehicleStatus; overdue?: boolean }) {
  const s = overdue && status === "rented" ? { label: "Overdue", cls: "text-crimson bg-crimson/10 border-crimson/25" } : vStatus[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium", s.cls)}>
      {status === "immobilised" ? <Lock className="h-3 w-3" /> : status === "rented" && !overdue ? <LiveDot className="h-1.5 w-1.5" /> : null}
      {s.label}
    </span>
  );
});

const rStatus: Record<RentalStatus, { label: string; cls: string }> = {
  active: { label: "Active", cls: "text-teal bg-teal/10 border-teal/20" },
  "due-soon": { label: "Due soon", cls: "text-amber bg-amber/10 border-amber/25" },
  overdue: { label: "Overdue", cls: "text-crimson bg-crimson/10 border-crimson/25" },
  completed: { label: "Completed", cls: "text-muted bg-line/[0.04] border-line/10" },
};

export function RentalStatusBadge({ status }: { status: RentalStatus }) {
  const s = rStatus[status];
  return <span className={cn("inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium", s.cls)}>{s.label}</span>;
}

export const docTone: Record<DocStatus, { label: string; text: string; bg: string; dot: string }> = {
  verified: { label: "Verified", text: "text-teal", bg: "bg-teal/10 border-teal/20", dot: "bg-teal" },
  pending: { label: "Pending", text: "text-amber", bg: "bg-amber/10 border-amber/25", dot: "bg-amber" },
  expired: { label: "Expired", text: "text-crimson", bg: "bg-crimson/10 border-crimson/25", dot: "bg-crimson" },
};

export function DocBadge({ status }: { status: DocStatus }) {
  const t = docTone[status];
  return <span className={cn("inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium", t.text, t.bg)}><span className={cn("h-1.5 w-1.5 rounded-full", t.dot)} />{t.label}</span>;
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return (
    <span
      className={cn("inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line/10 font-display text-[11px] font-semibold", className)}
      style={{ background: `linear-gradient(140deg, hsl(${h} 18% 28% / 0.9), hsl(${(h + 40) % 360} 14% 18% / 0.9))`, color: "rgb(238 233 224)" }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, body, className }: { icon: React.ComponentType<{ className?: string }>; title: string; body?: string; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-10 text-center", className)}>
      <div className="relative mb-4">
        <div className="absolute inset-0 rounded-full bg-gold/10 blur-xl" />
        <div className="relative flex h-12 w-12 items-center justify-center rounded-full border border-line/10 bg-surface-2">
          <Icon className="h-5 w-5 text-gold" />
        </div>
      </div>
      <p className="font-display text-sm font-semibold">{title}</p>
      {body && <p className="mt-1 max-w-xs text-[12.5px] text-muted">{body}</p>}
    </div>
  );
}

export function ProgressBar({ value, tone = "gold", className }: { value: number; tone?: "gold" | "crimson" | "amber" | "teal"; className?: string }) {
  const c = { gold: "bg-gold", crimson: "bg-crimson", amber: "bg-amber", teal: "bg-teal" }[tone];
  return (
    <div className={cn("h-1 w-full overflow-hidden rounded-full bg-line/[0.07]", className)}>
      <motion.div className={cn("h-full rounded-full", c)} initial={{ width: 0 }} animate={{ width: `${Math.min(100, value * 100)}%` }} transition={{ type: "spring", stiffness: 90, damping: 20 }} />
    </div>
  );
}

export function SectionTitle({ eyebrow, title, right, className }: { eyebrow?: string; title: React.ReactNode; right?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-3", className)}>
      <div>
        {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
        <h2 className="font-display text-[15px] font-semibold tracking-tight">{title}</h2>
      </div>
      {right}
    </div>
  );
}
