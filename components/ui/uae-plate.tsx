import { memo } from "react";
import { EMIRATES } from "@/lib/mock/constants";
import { cn } from "@/lib/utils";
import type { Emirate } from "@/types";

const SIZES = { xs: 13, sm: 17, md: 22, lg: 34, xl: 48 } as const;

interface UaePlateProps {
  emirate: Emirate;
  code: string;
  number: string;
  size?: keyof typeof SIZES;
  className?: string;
}

/** Realistic UAE number plate. All dimensions are em-based so it scales cleanly. */
export const UaePlate = memo(function UaePlate({ emirate, code, number, size = "md", className }: UaePlateProps) {
  const e = EMIRATES[emirate];
  const boxed = e.style === "number";
  return (
    <span
      role="img"
      aria-label={`${e.en} plate ${code} ${number}`}
      className={cn("relative inline-flex shrink-0 select-none flex-col overflow-hidden align-middle", className)}
      style={{
        fontSize: SIZES[size],
        background: "linear-gradient(180deg,#FFFFFF 0%,#F3F3F1 100%)",
        color: "#0D0D0D",
        border: "0.085em solid #111",
        borderRadius: "0.2em",
        boxShadow: "inset 0 0 0 0.06em #fff, inset 0 0 0 0.1em rgba(0,0,0,0.18), 0 0.08em 0.25em rgba(0,0,0,0.35)",
        minWidth: "5.2em",
      }}
    >
      <span
        className="flex items-center justify-between gap-[0.5em] px-[0.42em] pt-[0.16em] font-sans font-bold leading-none"
        style={{ fontSize: "0.3em", letterSpacing: "0.12em", color: boxed ? e.accent : "#111" }}
      >
        <span>{e.en}</span>
        <span lang="ar" dir="rtl" style={{ letterSpacing: 0, fontSize: "1.15em" }}>
          {e.ar}
        </span>
      </span>
      <span className="flex items-center gap-[0.22em] px-[0.28em] pb-[0.1em] pt-[0.02em] leading-none">
        {boxed ? (
          <span
            className="flex items-center justify-center font-mono font-bold"
            style={{ background: e.accent, color: "#fff", fontSize: "0.72em", minWidth: "1.5em", height: "1.25em", padding: "0 0.18em", borderRadius: "0.12em" }}
          >
            {code}
          </span>
        ) : (
          <span className="font-mono font-extrabold" style={{ fontSize: "0.86em", color: e.accent, minWidth: "0.8em", textAlign: "center" }}>
            {code}
          </span>
        )}
        <span className="flex-1 text-center font-mono font-extrabold" style={{ fontSize: "1em", letterSpacing: "0.05em" }}>
          {number}
        </span>
      </span>
    </span>
  );
});
