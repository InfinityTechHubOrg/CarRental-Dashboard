"use client";

import { Languages } from "lucide-react";
import { useFleet } from "@/stores/fleet-store";
import { useUi } from "@/stores/ui-store";
import { BRAND, TIMEZONE } from "@/lib/config";
import { fmtFullDate } from "@/lib/formatters";

function greeting(t: number) {
  const h = Number(new Intl.DateTimeFormat("en-US", { timeZone: TIMEZONE, hour: "numeric", hour12: false }).format(t));
  return h < 12 ? ["Good morning", "صباح الخير"] : h < 18 ? ["Good afternoon", "مساء الخير"] : ["Good evening", "مساء الخير"];
}

/** EN/AR stub: only this header flips direction, proving the logical-property layout. */
export function DashboardHeader() {
  const now = useFleet((s) => Math.floor(s.now / 60_000) * 60_000);
  const dir = useUi((s) => s.dashboardDir);
  const toggle = useUi((s) => s.toggleDashboardDir);
  const ar = dir === "rtl";
  const [en, arG] = now ? greeting(now) : ["Welcome back", "أهلاً بعودتك"];
  const first = BRAND.managerName.split(" ")[0];

  return (
    <header dir={dir} lang={ar ? "ar" : "en"} className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow">{ar ? "لوحة التحكم" : "Operations overview"}</p>
        <h1 className="mt-2 font-display text-[28px] font-semibold leading-tight tracking-tight md:text-[36px]">
          {ar ? `${arG}، ${BRAND.managerNameAr.split(" ")[0]}` : `${en}, ${first}`}
        </h1>
        <p className="mt-1.5 text-[13.5px] text-muted">
          {ar ? "جميع الأوقات بتوقيت الخليج" : `${now ? fmtFullDate(now) : ""} · All times in Gulf Standard Time`}
        </p>
      </div>
      <button
        onClick={toggle}
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-line/[0.08] px-3 text-[12px] text-muted transition-colors hover:border-gold/30 hover:text-foreground"
        aria-label="Toggle header language (demo)"
        aria-pressed={ar}
      >
        <Languages className="h-3.5 w-3.5" />
        <span className={ar ? "text-muted" : "font-semibold text-foreground"}>EN</span>
        <span className="text-subtle">/</span>
        <span className={ar ? "font-semibold text-foreground" : "text-muted"}>عربي</span>
      </button>
    </header>
  );
}
