"use client";

import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { MobileNav } from "./mobile-nav";
import { CommandPalette } from "./command-palette";
import { DemoControls } from "./demo-controls";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative z-10 min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-gold focus:px-3 focus:py-2 focus:text-black">
        Skip to content
      </a>
      <Sidebar />
      <div className="md:ps-[72px]">
        <Topbar />
        <main id="main" className="mx-auto w-full max-w-[1600px] px-4 pb-28 pt-6 md:px-8 md:pb-16">
          {children}
          <footer className="mt-12 border-t border-line/[0.06] pt-4 text-center text-[11px] text-subtle">Demo data — simulated, no real customers.</footer>
        </main>
      </div>
      <MobileNav />
      <CommandPalette />
      <DemoControls />
    </div>
  );
}
