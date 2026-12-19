import { VehicleGrid } from "@/components/vehicles/vehicle-grid";
import { BRAND } from "@/lib/config";

export const metadata = { title: `Fleet — ${BRAND.name}` };

export default function VehiclesPage() {
  return <VehicleGrid />;
}
