import { Suspense } from "react";
import { RentalsView } from "@/components/rentals/rentals-view";
import { BRAND } from "@/lib/config";

export const metadata = { title: `Rentals — ${BRAND.name}` };

export default function RentalsPage() {
  return (
    <Suspense>
      <RentalsView />
    </Suspense>
  );
}
