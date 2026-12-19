"use client";

import { useEffect } from "react";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import { MotionConfig, LayoutGroup } from "framer-motion";
import * as Tooltip from "@radix-ui/react-tooltip";
import { useFleet } from "@/stores/fleet-store";
import { SIM_CONFIG } from "@/lib/config";

function SimulationRunner() {
  const init = useFleet((s) => s.init);
  const setLoaded = useFleet((s) => s.setLoaded);
  const tick = useFleet((s) => s.tick);

  useEffect(() => {
    init();
    const load = setTimeout(setLoaded, SIM_CONFIG.fakeLoadMs);
    const id = setInterval(tick, SIM_CONFIG.tickMs);
    return () => {
      clearTimeout(load);
      clearInterval(id);
    };
  }, [init, setLoaded, tick]);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <MotionConfig reducedMotion="user">
        <Tooltip.Provider delayDuration={150}>
          <LayoutGroup>
            <SimulationRunner />
            {children}
          </LayoutGroup>
        </Tooltip.Provider>
        <Toaster
          position="bottom-left"
          gap={10}
          visibleToasts={4}
          toastOptions={{
            unstyled: true,
            classNames: {
              toast:
                "glass group flex w-[360px] items-start gap-3 rounded-xl px-4 py-3 text-sm text-foreground shadow-2xl",
              title: "font-medium text-[13px] num",
              description: "text-[12px] text-muted mt-0.5 leading-snug",
              icon: "mt-0.5 text-gold",
              success: "[&_[data-icon]]:text-teal",
              error: "border-crimson/40 [&_[data-icon]]:text-crimson",
              warning: "border-amber/40 [&_[data-icon]]:text-amber",
            },
          }}
        />
      </MotionConfig>
    </ThemeProvider>
  );
}
