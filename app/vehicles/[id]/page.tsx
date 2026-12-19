import { VehicleDetail } from "@/components/vehicles/vehicle-detail";

export default function VehiclePage({ params }: { params: { id: string } }) {
  return <VehicleDetail id={params.id} />;
}
