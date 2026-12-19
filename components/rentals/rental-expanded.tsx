"use client";

import { memo } from "react";
import Link from "next/link";
import { ArrowUpRight, Banknote, MapPin } from "lucide-react";
import { useFleet, useVehicle } from "@/stores/fleet-store";
import { rentalCharges } from "@/lib/simulation/rental-math";
import { fmtDateTime, formatAED } from "@/lib/formatters";
import { MiniMap } from "@/components/map/mini-map";
import { Ar } from "@/components/ui/ar";
import { DocumentChecklist } from "./documents";
import { FinesList } from "./fines-list";
import type { Rental } from "@/types";

function Panel({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line/[0.07] bg-surface/50 p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="eyebrow">{title}</p>
        {right}
      </div>
      {children}
    </div>
  );
}

const LiveLocation = memo(function LiveLocation({ vehicleId }: { vehicleId: string }) {
  const v = useVehicle(vehicleId);
  if (!v) return null;
  const t = v.telemetry;
  return (
    <div>
      <MiniMap lat={t.lat} lng={t.lng} heading={t.heading} tone={t.speed > 0 ? "teal" : "gold"} className="h-40 w-full" zoom={14} />
      <p className="mt-3 flex items-center gap-1.5 truncate text-[12px] text-muted">
        <MapPin className="h-3.5 w-3.5 shrink-0 text-gold" />
        <span className="truncate">{t.locationLabel}</span>
      </p>
      <p className="mt-0.5 truncate ps-5 text-[11.5px]">
        <Ar>{t.locationLabelAr}</Ar>
      </p>
      <p className="num mt-1 font-mono text-[11.5px] text-subtle">
        {Math.round(t.speed)} km/h · {t.ignition ? "Ignition on" : "Ignition off"}
      </p>
    </div>
  );
});

export const RentalExpanded = memo(function RentalExpanded({ rental }: { rental: Rental }) {
  const customer = useFleet((s) => s.customers[rental.customerId]!);
  const charges = rentalCharges(rental);

  return (
    <div className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-4">
      <Panel title="Documents">
        <DocumentChecklist docs={rental.documents} customer={customer} />
      </Panel>
      <Panel title="Fines & charges">
        <FinesList rental={rental} compact />
      </Panel>
      <Panel title="Payments">
        <dl className="space-y-1.5 text-[12px]">
          <div className="flex justify-between"><dt className="text-muted">Rental ({rental.bookedDays} × {formatAED(rental.dailyRate, false)})</dt><dd className="num font-mono">{formatAED(charges.base)}</dd></div>
          {rental.extras.map((e) => (
            <div key={e.label} className="flex justify-between"><dt className="text-muted">{e.label}</dt><dd className="num font-mono">{formatAED(e.perDay * rental.bookedDays)}</dd></div>
          ))}
          <div className="flex justify-between"><dt className="text-muted">VAT 5%</dt><dd className="num font-mono">{formatAED(charges.vat)}</dd></div>
          <div className="flex justify-between border-t border-line/[0.06] pt-1.5 font-medium"><dt>Total</dt><dd className="num font-mono">{formatAED(charges.total)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Security deposit (held)</dt><dd className="num font-mono">{formatAED(rental.deposit)}</dd></div>
        </dl>
        <ul className="mt-4 space-y-2">
          {rental.payments.map((p) => (
            <li key={p.id} className="flex items-center gap-2.5 rounded-lg bg-line/[0.03] px-2.5 py-2">
              <Banknote className="h-3.5 w-3.5 text-teal" />
              <div className="min-w-0 flex-1">
                <p className="text-[12px]">{p.note}</p>
                <p className="text-[10.5px] text-subtle">{fmtDateTime(p.timestamp)} · {p.method}</p>
              </div>
              <span className="num font-mono text-[12px] text-teal">{formatAED(p.amount)}</span>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel
        title={rental.returnedAt ? "Returned" : "Live location"}
        right={
          <Link href={`/vehicles/${rental.vehicleId}`} className="inline-flex items-center gap-1 text-[11.5px] text-gold hover:underline">
            Vehicle <ArrowUpRight className="h-3 w-3" />
          </Link>
        }
      >
        <LiveLocation vehicleId={rental.vehicleId} />
      </Panel>
    </div>
  );
});
