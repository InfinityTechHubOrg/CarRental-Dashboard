"use client";

import { create } from "zustand";

interface UiState {
  paletteOpen: boolean;
  setPaletteOpen: (v: boolean) => void;
  dashboardDir: "ltr" | "rtl";
  toggleDashboardDir: () => void;
  demoOpen: boolean;
  setDemoOpen: (v: boolean) => void;
}

export const useUi = create<UiState>()((set) => ({
  paletteOpen: false,
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
  dashboardDir: "ltr",
  toggleDashboardDir: () => set((s) => ({ dashboardDir: s.dashboardDir === "ltr" ? "rtl" : "ltr" })),
  demoOpen: false,
  setDemoOpen: (demoOpen) => set({ demoOpen }),
}));
