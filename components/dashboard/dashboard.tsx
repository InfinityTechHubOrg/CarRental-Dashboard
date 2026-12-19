"use client";

import { motion, type Variants } from "framer-motion";
import { useReady } from "@/stores/fleet-store";
import { Skeleton } from "@/components/ui/primitives";
import { DashboardHeader } from "./dashboard-header";
import { HeroFleet } from "./hero-fleet";
import { WeeklyRevenue } from "./weekly-revenue";
import { RevenueByVehicle } from "./revenue-by-vehicle";
import { RevenueBreakdown } from "./revenue-breakdown";
import { ActivityFeed } from "./activity-feed";
import { OverdueIdleSection } from "./overdue-idle";

const container: Variants = { show: { transition: { staggerChildren: 0.045 } } };
const item: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 260, damping: 28 } },
};

function DashboardSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-12" aria-busy="true" aria-label="Loading dashboard">
      <Skeleton className="h-[460px] lg:col-span-5" />
      <Skeleton className="h-[460px] lg:col-span-7" />
      <Skeleton className="h-[340px] lg:col-span-12" />
      <Skeleton className="h-[380px] lg:col-span-5" />
      <Skeleton className="h-[380px] lg:col-span-3" />
      <Skeleton className="h-[380px] lg:col-span-4" />
    </div>
  );
}

export function Dashboard() {
  const ready = useReady();
  return (
    <div className="space-y-8">
      <DashboardHeader />
      {!ready ? (
        <DashboardSkeleton />
      ) : (
        <motion.div variants={container} initial="hidden" animate="show" className="grid gap-5 lg:grid-cols-12">
          <motion.div variants={item} className="lg:col-span-5">
            <HeroFleet />
          </motion.div>
          <motion.div variants={item} className="lg:col-span-7">
            <WeeklyRevenue />
          </motion.div>
          <motion.div variants={item} className="mt-3 lg:col-span-12">
            <OverdueIdleSection />
          </motion.div>
          <motion.div variants={item} className="mt-3 lg:col-span-5">
            <RevenueByVehicle />
          </motion.div>
          <motion.div variants={item} className="mt-3 md:grid md:grid-cols-2 md:gap-5 lg:col-span-7 lg:grid-cols-[minmax(0,3fr)_minmax(0,4fr)]">
            <RevenueBreakdown />
            <div className="mt-5 md:mt-0">
              <ActivityFeed />
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}
