"use client";

import { memo } from "react";
import { Moon, Search, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useFleet } from "@/stores/fleet-store";
import { useUi } from "@/stores/ui-store";
import { fmtClock, fmtFullDate } from "@/lib/formatters";
import { LiveDot } from "@/components/ui/primitives";
import { LogoMark } from "./logo";
import { Notifications } from "./notifications";

const LiveClock = memo(function LiveClock() {
  const now = useFleet((s) => s.now);
  const speed = useFleet((s) => s.speed);
  const paused = useFleet((s) => s.paused);
  if (!now) return <div className="h-9 w-40" />;
  return (
    <div className="hidden items-center gap-3 rounded-lg border border-line/[0.07] bg-line/[0.02] px-3 py-1.5 lg:flex" aria-label="Current time in Gulf Standard Time">
      <LiveDot tone={paused ? "amber" : "teal"} />
      <div className="leading-tight">
        <p className="num font-mono text-[12.5px] font-medium">{fmtClock(now)}</p>
        <p className="text-[10px] text-muted">
          {fmtFullDate(now)} · GST{speed > 1 ? ` · ${speed}x` : ""}
        </p>
      </div>
    </div>
  );
});

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const toggle = () => {
    const root = document.documentElement;
    root.classList.add("theme-transition");
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
    window.setTimeout(() => root.classList.remove("theme-transition"), 400);
  };
  return (
    <button onClick={toggle} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-line/[0.05] hover:text-foreground" aria-label="Toggle colour theme">
      <Sun className="h-[17px] w-[17px] dark:hidden" strokeWidth={1.75} />
      <Moon className="hidden h-[17px] w-[17px] dark:block" strokeWidth={1.75} />
    </button>
  );
}

export function Topbar() {
  const setPaletteOpen = useUi((s) => s.setPaletteOpen);
  return (
    <header className="sticky top-0 z-30 border-b border-line/[0.06] bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-4 md:px-8">
        <LogoMark className="md:hidden" />
        <button
          onClick={() => setPaletteOpen(true)}
          className="group flex h-9 w-full max-w-[420px] items-center gap-2.5 rounded-lg border border-line/[0.08] bg-line/[0.02] px-3 text-[13px] text-muted transition-colors hover:border-gold/30 hover:text-foreground"
          aria-label="Search plates, customers or contracts"
        >
          <Search className="h-4 w-4" strokeWidth={1.75} />
          <span className="truncate">Search plate, customer, contract…</span>
          <kbd className="ms-auto hidden rounded border border-line/10 bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] sm:inline">⌘K</kbd>
        </button>
        <div className="ms-auto flex items-center gap-1.5">
          <LiveClock />
          <ThemeToggle />
          <Notifications />
        </div>
      </div>
    </header>
  );
}
