import { VehicleDetail } from "@/components/vehicles/vehicle-detail";
import { createSeed } from "@/lib/mock/seed";

export const dynamicParams = false;

export function generateStaticParams() {
  return createSeed(Date.now()).vehicleIds.map((id) => ({ id }));
}

export default function VehiclePage({ params }: { params: { id: string } }) {
  return <VehicleDetail id={params.id} />;
}
