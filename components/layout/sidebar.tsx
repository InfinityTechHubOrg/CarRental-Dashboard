"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BRAND } from "@/lib/config";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/primitives";
import { LogoMark } from "./logo";
import { NAV_ITEMS, isActive } from "./nav-items";

export function Sidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <motion.aside
      onHoverStart={() => setOpen(true)}
      onHoverEnd={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      animate={{ width: open ? 232 : 72 }}
      transition={{ type: "spring", stiffness: 420, damping: 36, mass: 0.7 }}
      className="fixed inset-y-0 start-0 z-40 hidden flex-col overflow-hidden border-e border-line/[0.07] bg-background/80 backdrop-blur-xl md:flex"
      aria-label="Primary"
    >
      <div className="flex h-16 items-center gap-3 ps-[19px]">
        <LogoMark className="shrink-0" />
        <AnimatePresence>
          {open && (
            <motion.div initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -6 }} transition={{ duration: 0.15 }} className="whitespace-nowrap">
              <p className="font-display text-[14px] font-semibold tracking-tight">{BRAND.name}</p>
              <p className="text-[10.5px] text-muted">{BRAND.tagline}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <nav className="mt-6 flex flex-1 flex-col gap-1 px-3">
        {NAV_ITEMS.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex h-11 items-center gap-3.5 rounded-lg ps-[14px] text-[13.5px] transition-colors",
                active ? "text-foreground" : "text-muted hover:text-foreground",
              )}
            >
              {active && (
                <motion.span
                  layoutId="nav-active"
                  className="absolute inset-0 rounded-lg border border-line/[0.07] bg-line/[0.04]"
                  transition={{ type: "spring", stiffness: 480, damping: 38 }}
                >
                  <span className="absolute inset-y-2.5 start-[-12px] w-[3px] rounded-full bg-gold shadow-[0_0_12px_rgb(var(--gold)/0.8)]" />
                </motion.span>
              )}
              <Icon className={cn("relative h-[18px] w-[18px] shrink-0 transition-colors", active && "text-gold")} strokeWidth={1.75} />
              <motion.span animate={{ opacity: open ? 1 : 0 }} transition={{ duration: 0.12 }} className="relative whitespace-nowrap font-medium">
                {item.label}
              </motion.span>
            </Link>
          );
        })}
      </nav>

      <div className="flex items-center gap-3 border-t border-line/[0.06] p-4 ps-[18px]">
        <Avatar name={BRAND.managerName} className="h-9 w-9" />
        <motion.div animate={{ opacity: open ? 1 : 0 }} className="whitespace-nowrap">
          <p className="text-[12.5px] font-medium">{BRAND.managerName}</p>
          <p className="text-[11px] text-muted">{BRAND.managerRole}</p>
        </motion.div>
      </div>
    </motion.aside>
  );
}
