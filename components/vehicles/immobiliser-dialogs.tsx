"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, CircleAlert, Loader2, Lock, MessageSquareText, ShieldCheck, Unlock, X } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { UaePlate } from "@/components/ui/uae-plate";
import { HoldButton } from "./hold-button";
import { useActiveRental, useFleet, useVehicle } from "@/stores/fleet-store";
import { BRAND, SIM_CONFIG } from "@/lib/config";
import { fmtDuration } from "@/lib/formatters";
import { digits, createRng, hashString } from "@/lib/random";
import { cn } from "@/lib/utils";

const REASONS = [
  "Overdue — customer unreachable",
  "Overdue — refused to return",
  "Non-payment of balance",
  "Suspected theft / unauthorised driver",
  "Contract breach — cross-border travel",
];

interface Stage {
  label: string;
  detail: string;
  ms: number;
}

const ENGAGE_STAGES: Stage[] = [
  { label: "Sending command", detail: "Encrypted IMMOBILISE over LTE-M", ms: 1100 },
  { label: "Awaiting telematics ACK", detail: "Unit confirms ignition off, speed 0", ms: 1600 },
  { label: "Immobiliser engaged", detail: "Starter relay locked", ms: 700 },
];

const RELEASE_STAGES: Stage[] = [
  { label: "Sending release", detail: "Manager-authorised RELEASE command", ms: 900 },
  { label: "Awaiting telematics ACK", detail: "Unit confirms relay unlocked", ms: 1200 },
  { label: "Restart permitted", detail: "Customer can start the vehicle", ms: 500 },
];

function useStageRunner(stages: Stage[], running: boolean, onDone: () => void) {
  const [idx, setIdx] = useState(-1);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    if (!running) {
      setIdx(-1);
      return;
    }
    let cancelled = false;
    let i = 0;
    setIdx(0);
    const next = () => {
      if (cancelled) return;
      window.setTimeout(() => {
        if (cancelled) return;
        i++;
        setIdx(i);
        if (i < stages.length) next();
        else doneRef.current();
      }, stages[i]!.ms);
    };
    next();
    return () => {
      cancelled = true;
    };
  }, [running, stages]);
  return idx;
}

function Timeline({ stages, idx, tone }: { stages: Stage[]; idx: number; tone: "crimson" | "teal" }) {
  const pct = Math.min(1, Math.max(0, idx) / stages.length);
  return (
    <div className="space-y-4">
      <div className="h-1 overflow-hidden rounded-full bg-line/[0.07]">
        <motion.div className={cn("h-full", tone === "crimson" ? "bg-crimson" : "bg-teal")} animate={{ width: `${pct * 100}%` }} transition={{ ease: "easeOut", duration: 0.5 }} />
      </div>
      <ol className="relative space-y-4 ps-1" aria-live="polite">
        {stages.map((s, i) => {
          const state = idx > i ? "done" : idx === i ? "active" : "todo";
          return (
            <motion.li key={s.label} initial={{ opacity: 0, x: -6 }} animate={{ opacity: state === "todo" ? 0.45 : 1, x: 0 }} transition={{ delay: i * 0.05 }} className="flex items-start gap-3">
              <span
                className={cn(
                  "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border",
                  state === "done" && (tone === "crimson" ? "border-crimson/40 bg-crimson/15 text-crimson" : "border-teal/40 bg-teal/15 text-teal"),
                  state === "active" && "border-gold/40 bg-gold/10 text-gold",
                  state === "todo" && "border-line/10 text-subtle",
                )}
              >
                {state === "done" ? <Check className="h-3.5 w-3.5" /> : state === "active" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
              </span>
              <div>
                <p className="text-[13.5px] font-medium">{s.label}</p>
                <p className="text-[12px] text-muted">{s.detail}</p>
              </div>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}

function CheckRow({ ok, label, value }: { ok: boolean; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <span className={cn("flex h-5 w-5 items-center justify-center rounded-full", ok ? "bg-teal/15 text-teal" : "bg-crimson/15 text-crimson")}>
        {ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
      </span>
      <span className="text-[13px]">{label}</span>
      <span className="num ms-auto font-mono text-[12px] text-muted">{value}</span>
    </div>
  );
}

export function ImmobiliseDialog({ vehicleId, open, onOpenChange }: { vehicleId: string; open: boolean; onOpenChange: (v: boolean) => void }) {
  const v = useVehicle(vehicleId);
  const rental = useActiveRental(vehicleId);
  const customer = useFleet((s) => (rental ? s.customers[rental.customerId] : undefined));
  const now = useFleet((s) => s.now);
  const immobilise = useFleet((s) => s.immobilise);
  const [phase, setPhase] = useState<"confirm" | "sending" | "done">("confirm");
  const [typed, setTyped] = useState("");
  const [reason, setReason] = useState(REASONS[0]!);
  const issuedAt = useRef(0);

  useEffect(() => {
    if (open) {
      setPhase("confirm");
      setTyped("");
      setReason(REASONS[0]!);
    }
  }, [open]);

  const idx = useStageRunner(ENGAGE_STAGES, phase === "sending", () => {
    immobilise(vehicleId, reason, BRAND.managerName, issuedAt.current);
    setPhase("done");
  });

  if (!v) return null;
  const t = v.telemetry;
  const stationary = t.speed === 0;
  const idleOk = t.idleSeconds >= SIM_CONFIG.idleThresholdSec;
  const overdue = rental ? now - rental.dueAt : 0;
  const allOk = stationary && idleOk && overdue > 0 && !t.immobilised;
  const typedOk = typed.replace(/\s/g, "").toUpperCase() === `${v.plate.code}${v.plate.number}`.toUpperCase() || typed.trim() === v.plate.number;
  const imei = `35${digits(createRng(hashString(v.id)), 13)}`;

  const start = () => {
    if (!allOk) return;
    issuedAt.current = now;
    setPhase("sending");
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => phase !== "sending" && onOpenChange(o)}
      tone="danger"
      title={phase === "done" ? "Vehicle immobilised" : "Disable vehicle (immobilise)"}
      description={phase === "confirm" ? "Remotely prevents the engine from restarting. Never sent to a moving vehicle." : undefined}
    >
      <div className="mb-5 flex items-center gap-4 rounded-xl border border-line/[0.07] bg-line/[0.02] p-3">
        <UaePlate {...v.plate} size="md" />
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-medium">
            {v.make} {v.model} · {v.year}
          </p>
          <p className="truncate text-[12px] text-muted">{t.locationLabel}</p>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {phase === "confirm" && (
          <motion.div key="confirm" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            <p className="eyebrow mb-1">Safety checks</p>
            <div className="mb-4 divide-y divide-line/[0.06]">
              <CheckRow ok={stationary} label="Vehicle stationary" value={`${Math.round(t.speed)} km/h`} />
              <CheckRow ok={!t.ignition} label="Ignition off" value={t.ignition ? "ON" : "OFF"} />
              <CheckRow ok={idleOk} label="Idle at least 5 minutes" value={fmtDuration(t.idleSeconds * 1000, true)} />
              <CheckRow ok={overdue > 0} label="Rental period expired" value={overdue > 0 ? `+${fmtDuration(overdue)}` : "Not overdue"} />
            </div>

            {!stationary && (
              <div className="mb-4 flex items-start gap-2 rounded-lg border border-crimson/30 bg-crimson/10 p-3 text-[12.5px] text-crimson">
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /> Vehicle is moving. Immobilisation is blocked for safety.
              </div>
            )}

            <label className="mb-1.5 block text-[12px] font-medium text-muted" htmlFor="imm-reason">
              Reason
            </label>
            <select id="imm-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="mb-4 h-10 w-full rounded-lg border border-line/10 bg-surface-2 px-3 text-[13px] outline-none focus:border-gold/50">
              {REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>

            <div className="mb-4 rounded-lg border border-line/[0.07] bg-line/[0.02] p-3">
              <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-medium text-muted">
                <MessageSquareText className="h-3.5 w-3.5" /> Customer notice — SMS to {customer?.phone}
              </p>
              <p className="text-[12.5px] leading-relaxed">
                Dear {customer?.name.split(" ")[0]}, your rental {rental?.contractNo} is overdue. For security the vehicle has been remotely disabled and cannot be restarted. Please call {BRAND.name} on {BRAND.supportPhone}.
              </p>
            </div>

            <label className="mb-1.5 block text-[12px] font-medium text-muted" htmlFor="imm-plate">
              Type the plate number <span className="font-mono text-foreground">{v.plate.number}</span> to confirm, or press and hold
            </label>
            <input
              id="imm-plate"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={v.plate.number}
              autoComplete="off"
              className="num mb-4 h-10 w-full rounded-lg border border-line/10 bg-surface-2 px-3 font-mono text-[14px] tracking-widest outline-none focus:border-gold/50"
            />

            <HoldButton disabled={!allOk} instant={typedOk} onComplete={start} instantLabel={<><Lock className="h-4 w-4" /> Disable vehicle now</>}>
              <Lock className="h-4 w-4" /> Hold 2s to disable vehicle
            </HoldButton>
            <p className="mt-3 text-center text-[11px] text-subtle">Demo — simulated telematics commands</p>
          </motion.div>
        )}

        {phase !== "confirm" && (
          <motion.div key="sending" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
            <p className="eyebrow mb-3">
              Telematics unit · IMEI <span className="font-mono normal-case tracking-normal">{imei}</span>
            </p>
            <Timeline stages={ENGAGE_STAGES} idx={idx === -1 && phase === "done" ? ENGAGE_STAGES.length : idx} tone="crimson" />
            <AnimatePresence>
              {phase === "done" && (
                <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="mt-6 flex items-center gap-3 rounded-xl border border-crimson/30 bg-crimson/10 p-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-crimson/20 text-crimson">
                    <Lock className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-[13.5px] font-semibold">Restart locked</p>
                    <p className="text-[12px] text-muted">Agency authorisation required to re-enable.</p>
                  </div>
                  <Button size="sm" className="ms-auto" onClick={() => onOpenChange(false)}>
                    Done
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </Dialog>
  );
}

export function ReEnableDialog({ vehicleId, open, onOpenChange }: { vehicleId: string; open: boolean; onOpenChange: (v: boolean) => void }) {
  const v = useVehicle(vehicleId);
  const reEnable = useFleet((s) => s.reEnable);
  const [phase, setPhase] = useState<"confirm" | "sending" | "done">("confirm");
  const [pin, setPin] = useState("");
  const [note, setNote] = useState("Balance settled — customer returning vehicle");

  useEffect(() => {
    if (open) {
      setPhase("confirm");
      setPin("");
    }
  }, [open]);

  const idx = useStageRunner(RELEASE_STAGES, phase === "sending", () => {
    reEnable(vehicleId, BRAND.managerName, note);
    setPhase("done");
  });

  if (!v) return null;
  const pinOk = /^\d{4}$/.test(pin);

  return (
    <Dialog open={open} onOpenChange={(o) => phase !== "sending" && onOpenChange(o)} title="Re-enable vehicle" description="Agency-only action. Requires fleet manager authorisation.">
      <div className="mb-5 flex items-center gap-4 rounded-xl border border-line/[0.07] bg-line/[0.02] p-3">
        <UaePlate {...v.plate} size="md" />
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-medium">
            {v.make} {v.model}
          </p>
          <p className="flex items-center gap-1.5 text-[12px] text-crimson">
            <Lock className="h-3 w-3" /> Restart locked
          </p>
        </div>
      </div>
      {phase === "confirm" ? (
        <div>
          <div className="mb-4 flex items-center gap-3 rounded-lg border border-line/[0.07] p-3">
            <ShieldCheck className="h-4 w-4 text-gold" />
            <div className="text-[12.5px]">
              <p className="font-medium">{BRAND.managerName}</p>
              <p className="text-muted">{BRAND.managerRole} · authorising manager</p>
            </div>
          </div>
          <label htmlFor="re-pin" className="mb-1.5 block text-[12px] font-medium text-muted">
            Manager PIN <span className="text-subtle">(demo: any 4 digits)</span>
          </label>
          <input
            id="re-pin"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            className="num mb-4 h-10 w-full rounded-lg border border-line/10 bg-surface-2 px-3 font-mono text-[16px] tracking-[0.6em] outline-none focus:border-gold/50"
            type="password"
            autoComplete="off"
          />
          <label htmlFor="re-note" className="mb-1.5 block text-[12px] font-medium text-muted">
            Note for audit log
          </label>
          <textarea id="re-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="mb-5 w-full resize-none rounded-lg border border-line/10 bg-surface-2 p-3 text-[13px] outline-none focus:border-gold/50" />
          <Button variant="primary" size="lg" className="w-full" disabled={!pinOk || !note.trim()} onClick={() => setPhase("sending")} magnetic>
            <Unlock className="h-4 w-4" /> Authorise & re-enable
          </Button>
        </div>
      ) : (
        <div>
          <Timeline stages={RELEASE_STAGES} idx={phase === "done" ? RELEASE_STAGES.length : idx} tone="teal" />
          {phase === "done" && (
            <div className="mt-6 flex justify-end">
              <Button size="sm" onClick={() => onOpenChange(false)}>
                Close
              </Button>
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}
