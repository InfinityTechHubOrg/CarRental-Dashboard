"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui-store";
import { NAV_ITEMS, isActive } from "./nav-items";

export function MobileNav() {
  const pathname = usePathname();
  const setPaletteOpen = useUi((s) => s.setPaletteOpen);
  return (
    <nav
      aria-label="Primary"
      className="glass fixed inset-x-3 bottom-3 z-40 flex h-16 items-center justify-around rounded-2xl px-2 md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        const Icon = item.icon;
        return (
          <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={cn("relative flex h-12 w-16 flex-col items-center justify-center gap-1 rounded-xl text-[10.5px]", active ? "text-foreground" : "text-muted")}>
            {active && <motion.span layoutId="mnav-active" className="absolute inset-0 rounded-xl bg-line/[0.05]" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <Icon className={cn("relative h-[18px] w-[18px]", active && "text-gold")} strokeWidth={1.75} />
            <span className="relative">{item.label}</span>
          </Link>
        );
      })}
      <button onClick={() => setPaletteOpen(true)} className="flex h-12 w-16 flex-col items-center justify-center gap-1 text-[10.5px] text-muted" aria-label="Search">
        <Search className="h-[18px] w-[18px]" strokeWidth={1.75} />
        Search
      </button>
    </nav>
  );
}
