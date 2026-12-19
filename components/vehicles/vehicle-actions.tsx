"use client";

import { useState } from "react";
import { Lock, MessageSquare, Undo2, Unlock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useActiveRental, useFleet, useRentalFines, useVehicle } from "@/stores/fleet-store";
import { rentalFinance } from "@/lib/simulation/rental-math";
import { formatAED } from "@/lib/formatters";
import { SIM_CONFIG } from "@/lib/config";
import { cn } from "@/lib/utils";
import { ImmobiliseDialog, ReEnableDialog } from "./immobiliser-dialogs";

const TEMPLATES = [
  "Your rental is now overdue. Please return the vehicle or contact us to extend.",
  "Reminder: your return is due within 2 hours at the agreed branch.",
  "A traffic fine has been added to your rental. Details are in your account.",
];

export function VehicleActions({ vehicleId }: { vehicleId: string }) {
  const v = useVehicle(vehicleId)!;
  const rental = useActiveRental(vehicleId);
  const customer = useFleet((s) => (rental ? s.customers[rental.customerId] : undefined));
  const overdue = useFleet((s) => (rental ? s.now > rental.dueAt : false));
  const [dlg, setDlg] = useState<null | "disable" | "enable" | "message" | "return">(null);
  const t = v.telemetry;
  const stationaryIdle = t.speed === 0 && t.idleSeconds >= SIM_CONFIG.idleThresholdSec;
  const canDisable = !!rental && overdue && stationaryIdle;
  const disableHint = !rental ? "No active rental" : !overdue ? "Rental not overdue" : t.speed > 0 ? "Vehicle moving — blocked" : !stationaryIdle ? "Needs 5 min idle" : "";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {t.immobilised ? (
        <Button variant="outline" onClick={() => setDlg("enable")}>
          <Unlock className="h-4 w-4 text-teal" /> Re-enable vehicle
        </Button>
      ) : (
        <div className="flex flex-col items-start">
          <Button variant="danger" magnetic disabled={!canDisable} onClick={() => setDlg("disable")} title={disableHint || undefined}>
            <Lock className="h-4 w-4" /> Disable vehicle
          </Button>
        </div>
      )}
      <Button variant="outline" disabled={!rental} onClick={() => setDlg("message")}>
        <MessageSquare className="h-4 w-4" /> Message customer
      </Button>
      <Button variant="primary" magnetic disabled={!rental} onClick={() => setDlg("return")}>
        <Undo2 className="h-4 w-4" /> Mark returned
      </Button>
      {!t.immobilised && disableHint && <span className={cn("w-full text-[11px] text-subtle md:w-auto")}>Disable: {disableHint}</span>}

      <ImmobiliseDialog vehicleId={vehicleId} open={dlg === "disable"} onOpenChange={(o) => setDlg(o ? "disable" : null)} />
      <ReEnableDialog vehicleId={vehicleId} open={dlg === "enable"} onOpenChange={(o) => setDlg(o ? "enable" : null)} />
      {rental && customer && (
        <>
          <MessageDialog open={dlg === "message"} onOpenChange={(o) => setDlg(o ? "message" : null)} vehicleId={vehicleId} to={`${customer.name} · ${customer.phone}`} />
          <ReturnDialog open={dlg === "return"} onOpenChange={(o) => setDlg(o ? "return" : null)} rentalId={rental.id} />
        </>
      )}
    </div>
  );
}

function MessageDialog({ open, onOpenChange, vehicleId, to }: { open: boolean; onOpenChange: (v: boolean) => void; vehicleId: string; to: string }) {
  const [text, setText] = useState(TEMPLATES[0]!);
  const send = useFleet((s) => s.sendMessage);
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Message customer" description={`SMS + WhatsApp to ${to} (simulated)`}>
      <div className="mb-3 flex flex-wrap gap-2">
        {TEMPLATES.map((tpl, i) => (
          <button key={i} onClick={() => setText(tpl)} className={cn("rounded-full border px-3 py-1 text-[11.5px] transition-colors", text === tpl ? "border-gold/50 bg-gold/10 text-gold" : "border-line/10 text-muted hover:text-foreground")}>
            {["Overdue", "Due soon", "New fine"][i]}
          </button>
        ))}
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} aria-label="Message" className="w-full resize-none rounded-lg border border-line/10 bg-surface-2 p-3 text-[13px] outline-none focus:border-gold/50" />
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button variant="primary" magnetic disabled={!text.trim()} onClick={() => { send(vehicleId, text.trim()); onOpenChange(false); }}>
          <MessageSquare className="h-4 w-4" /> Send
        </Button>
      </div>
    </Dialog>
  );
}

function ReturnDialog({ open, onOpenChange, rentalId }: { open: boolean; onOpenChange: (v: boolean) => void; rentalId: string }) {
  const rental = useFleet((s) => s.rentals[rentalId]!);
  const fines = useRentalFines(rentalId);
  const now = useFleet((s) => s.now);
  const markReturned = useFleet((s) => s.markReturned);
  const f = rentalFinance(rental, fines, now);
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Mark vehicle returned" description={`Closes ${rental.contractNo} at ${rental.returnBranch}.`}>
      <dl className="space-y-2 rounded-xl border border-line/[0.07] bg-line/[0.02] p-4 text-[13px]">
        <div className="flex justify-between"><dt className="text-muted">Rental balance (settled now)</dt><dd className="num font-mono">{formatAED(f.rentalBalance)}</dd></div>
        <div className="flex justify-between"><dt className="text-muted">Overdue penalty</dt><dd className="num font-mono text-crimson">{formatAED(f.penalty)}</dd></div>
        <div className="flex justify-between"><dt className="text-muted">Unpaid fines → deposit</dt><dd className="num font-mono">{formatAED(f.finesUnpaid - f.penalty)}</dd></div>
        <div className="flex justify-between border-t border-line/[0.07] pt-2 font-medium"><dt>Deposit held</dt><dd className="num font-mono">{formatAED(rental.deposit)}</dd></div>
      </dl>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button variant="primary" magnetic onClick={() => { markReturned(rentalId); onOpenChange(false); }}>
          <Undo2 className="h-4 w-4" /> Confirm return
        </Button>
      </div>
    </Dialog>
  );
}
