"use client";

import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import * as D from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "framer-motion";
import { CarFront, FileText, Gauge, Moon, ReceiptText, RotateCcw, Search, User } from "lucide-react";
import { useTheme } from "next-themes";
import { useFleet } from "@/stores/fleet-store";
import { useUi } from "@/stores/ui-store";
import { UaePlate } from "@/components/ui/uae-plate";
import { NAV_ITEMS } from "./nav-items";

const itemCls =
  "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] text-muted outline-none data-[selected=true]:bg-line/[0.05] data-[selected=true]:text-foreground";
const groupCls = "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[10.5px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.14em] [&_[cmdk-group-heading]]:text-subtle";

export function CommandPalette() {
  const open = useUi((s) => s.paletteOpen);
  const setOpen = useUi((s) => s.setPaletteOpen);
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const vehicleIds = useFleet((s) => s.vehicleIds);
  const rentals = useFleet((s) => s.rentals);
  const rentalIds = useFleet((s) => s.rentalIds);
  const customers = useFleet((s) => s.customers);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!useUi.getState().paletteOpen);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  // Vehicle positions change every tick; only plate/model matter here.
  const vehicleList = useMemo(() => {
    const vehicles = useFleet.getState().vehicles;
    return vehicleIds.map((id) => ({ id, plate: vehicles[id]!.plate, name: `${vehicles[id]!.make} ${vehicles[id]!.model}` }));
  }, [vehicleIds]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <AnimatePresence>
        {open && (
          <D.Portal forceMount>
            <D.Overlay asChild forceMount>
              <motion.div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            </D.Overlay>
            <D.Content asChild forceMount aria-describedby={undefined}>
              <motion.div
                initial={{ opacity: 0, y: -12, scale: 0.98, x: "-50%" }}
                animate={{ opacity: 1, y: 0, scale: 1, x: "-50%" }}
                exit={{ opacity: 0, y: -8, scale: 0.98, x: "-50%" }}
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                className="glass fixed left-1/2 top-[12vh] z-50 w-[min(620px,calc(100vw-24px))] overflow-hidden rounded-2xl !bg-surface/95"
              >
                <D.Title className="sr-only">Command palette</D.Title>
                <Command loop label="Command palette">
                  <div className="flex items-center gap-3 border-b border-line/[0.07] px-4">
                    <Search className="h-4 w-4 text-muted" />
                    <Command.Input autoFocus placeholder="Jump to a plate, customer or contract…" className="h-14 flex-1 bg-transparent text-[14px] outline-none placeholder:text-subtle" />
                    <kbd className="rounded border border-line/10 px-1.5 py-0.5 font-mono text-[10px] text-muted">ESC</kbd>
                  </div>
                  <Command.List className="max-h-[min(440px,60vh)] overflow-y-auto p-2 scrollbar-thin">
                    <Command.Empty className="py-10 text-center text-[13px] text-muted">No matches. Try a plate number like “48213”.</Command.Empty>
                    <Command.Group heading="Pages" className={groupCls}>
                      {NAV_ITEMS.map((n) => (
                        <Command.Item key={n.href} value={`page ${n.label}`} onSelect={() => go(n.href)} className={itemCls}>
                          <n.icon className="h-4 w-4" /> {n.label}
                        </Command.Item>
                      ))}
                    </Command.Group>
                    <Command.Group heading="Vehicles" className={groupCls}>
                      {vehicleList.map((v) => (
                        <Command.Item key={v.id} value={`${v.plate.code} ${v.plate.number} ${v.plate.number} ${v.name} ${v.plate.emirate}`} onSelect={() => go(`/vehicles/${v.id}`)} className={itemCls}>
                          <UaePlate {...v.plate} size="xs" />
                          <span className="text-foreground">{v.name}</span>
                          <CarFront className="ms-auto h-3.5 w-3.5 opacity-50" />
                        </Command.Item>
                      ))}
                    </Command.Group>
                    <Command.Group heading="Customers & contracts" className={groupCls}>
                      {rentalIds.map((rid) => {
                        const r = rentals[rid]!;
                        const c = customers[r.customerId]!;
                        return (
                          <Command.Item key={rid} value={`${c.name} ${r.contractNo} ${c.phone}`} onSelect={() => go(r.returnedAt ? `/rentals?q=${encodeURIComponent(r.contractNo)}` : `/vehicles/${r.vehicleId}`)} className={itemCls}>
                            <User className="h-4 w-4" />
                            <span className="text-foreground">{c.name}</span>
                            <span className="ms-auto flex items-center gap-1.5 font-mono text-[11px]">
                              <FileText className="h-3 w-3" /> {r.contractNo}
                            </span>
                          </Command.Item>
                        );
                      })}
                    </Command.Group>
                    <Command.Group heading="Actions" className={groupCls}>
                      <Command.Item value="toggle theme dark light" onSelect={() => { setTheme(resolvedTheme === "dark" ? "light" : "dark"); setOpen(false); }} className={itemCls}>
                        <Moon className="h-4 w-4" /> Toggle theme
                      </Command.Item>
                      <Command.Item value="demo force fine" onSelect={() => { useFleet.getState().forceFine(); setOpen(false); }} className={itemCls}>
                        <ReceiptText className="h-4 w-4" /> Demo: issue a random fine
                      </Command.Item>
                      <Command.Item value="demo force overdue idle" onSelect={() => { useFleet.getState().forceOverdueIdle(); setOpen(false); }} className={itemCls}>
                        <Gauge className="h-4 w-4" /> Demo: force a vehicle overdue + idle
                      </Command.Item>
                      <Command.Item value="demo reset" onSelect={() => { useFleet.getState().reset(); setOpen(false); }} className={itemCls}>
                        <RotateCcw className="h-4 w-4" /> Demo: reset
                      </Command.Item>
                    </Command.Group>
                  </Command.List>
                </Command>
              </motion.div>
            </D.Content>
          </D.Portal>
        )}
      </AnimatePresence>
    </D.Root>
  );
}
