"use client";

import * as D from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface DialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  tone?: "default" | "danger";
}

export function Dialog({ open, onOpenChange, title, description, children, className, tone = "default" }: DialogProps) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <D.Portal forceMount>
            <D.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[3px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              />
            </D.Overlay>
            <D.Content asChild forceMount>
              <motion.div
                className={cn(
                  "glass fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[min(560px,calc(100vw-24px))] overflow-y-auto rounded-2xl p-6 scrollbar-thin",
                  "!bg-surface/95",
                  tone === "danger" && "border-crimson/30",
                  className,
                )}
                initial={{ opacity: 0, scale: 0.96, x: "-50%", y: "-46%" }}
                animate={{ opacity: 1, scale: 1, x: "-50%", y: "-50%" }}
                exit={{ opacity: 0, scale: 0.97, x: "-50%", y: "-48%" }}
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
              >
                <div className="mb-5 flex items-start justify-between gap-4">
                  <div>
                    <D.Title className="font-display text-lg font-semibold tracking-tight">{title}</D.Title>
                    {description && <D.Description className="mt-1 text-[13px] text-muted">{description}</D.Description>}
                  </div>
                  <D.Close className="rounded-md p-1.5 text-muted transition-colors hover:bg-line/5 hover:text-foreground" aria-label="Close">
                    <X className="h-4 w-4" />
                  </D.Close>
                </div>
                {children}
              </motion.div>
            </D.Content>
          </D.Portal>
        )}
      </AnimatePresence>
    </D.Root>
  );
}
