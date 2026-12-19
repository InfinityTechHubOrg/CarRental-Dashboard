"use client";

import { memo, useState } from "react";
import * as Tooltip from "@radix-ui/react-tooltip";
import { motion } from "framer-motion";
import { CarFront, CreditCard, FileSignature, IdCard, ReceiptText } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { DocBadge, docTone } from "@/components/ui/primitives";
import { fmtDateTime } from "@/lib/formatters";
import { BRAND } from "@/lib/config";
import { cn } from "@/lib/utils";
import type { Customer, DocKind, DocumentItem } from "@/types";

export const DOC_ICON: Record<DocKind, React.ComponentType<{ className?: string }>> = {
  identity: IdCard,
  licence: CarFront,
  card: CreditCard,
  agreement: FileSignature,
  deposit: ReceiptText,
};

export const DocumentsStack = memo(function DocumentsStack({ docs }: { docs: DocumentItem[] }) {
  const worst = docs.some((d) => d.status === "expired") ? "expired" : docs.some((d) => d.status === "pending") ? "pending" : "verified";
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button className="flex items-center -space-x-1 rounded-md py-0.5 rtl:space-x-reverse" aria-label={`Documents: ${docs.filter((d) => d.status === "verified").length} of ${docs.length} verified`} onClick={(e) => e.stopPropagation()}>
          {docs.map((d) => {
            const Icon = DOC_ICON[d.kind];
            const t = docTone[d.status];
            return (
              <span key={d.id} className={cn("flex h-6 w-6 items-center justify-center rounded-full border bg-surface ring-2 ring-background", t.text, t.bg)}>
                <Icon className="h-3 w-3" />
              </span>
            );
          })}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="top" sideOffset={6} className="glass z-50 w-[280px] rounded-lg !bg-surface/95 p-3 text-[12px]">
          <p className={cn("mb-2 text-[11px] font-medium uppercase tracking-wider", docTone[worst].text)}>{worst === "verified" ? "All documents verified" : worst === "pending" ? "Action pending" : "Document expired"}</p>
          <ul className="space-y-1.5">
            {docs.map((d) => (
              <li key={d.id} className="flex items-center gap-2">
                <span className={cn("h-1.5 w-1.5 rounded-full", docTone[d.status].dot)} />
                <span className="truncate">{d.label}</span>
                <span className={cn("ms-auto text-[11px]", docTone[d.status].text)}>{docTone[d.status].label}</span>
              </li>
            ))}
          </ul>
          <Tooltip.Arrow className="fill-[rgb(var(--surface))]" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
});

function Lines({ n, className }: { n: number; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="h-1.5 rounded-full bg-black/10" style={{ width: `${60 + ((i * 37) % 38)}%` }} />
      ))}
    </div>
  );
}

/** Stylised placeholder rendering of a scanned document. */
function DocumentMock({ doc, customer }: { doc: DocumentItem; customer: Customer }) {
  const Icon = DOC_ICON[doc.kind];
  const card = doc.kind === "identity" || doc.kind === "licence" || doc.kind === "card";
  return (
    <div className="relative mx-auto overflow-hidden rounded-xl bg-[#EFEBE3] p-5 text-[#1b1a17] shadow-[0_20px_50px_-20px_rgba(0,0,0,0.6)]" style={{ aspectRatio: card ? "1.586" : "0.78", maxWidth: card ? 440 : 320 }}>
      <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "repeating-linear-gradient(45deg,#000 0 1px,transparent 1px 9px)" }} />
      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#8a6b32]">{doc.kind === "identity" && customer.type === "resident" ? "United Arab Emirates · Identity Card" : doc.label}</p>
          <p className="mt-0.5 font-mono text-[10px] text-black/60">{doc.reference}</p>
        </div>
        <Icon className="h-5 w-5 text-[#8a6b32]" />
      </div>
      {card ? (
        <div className="relative mt-5 flex gap-4">
          <div className="h-20 w-16 shrink-0 rounded-md bg-gradient-to-b from-black/15 to-black/25">
            <div className="mx-auto mt-3 h-7 w-7 rounded-full bg-black/20" />
            <div className="mx-auto mt-1 h-6 w-11 rounded-t-full bg-black/20" />
          </div>
          <div className="flex-1">
            <p className="text-[13px] font-semibold">{customer.name}</p>
            <p className="text-[10px] text-black/60">{customer.nationality}</p>
            <Lines n={3} className="mt-3" />
          </div>
        </div>
      ) : (
        <div className="relative mt-5">
          <p className="text-[12px] font-semibold">{BRAND.name} LLC</p>
          <p className="text-[10px] text-black/60">{customer.name}</p>
          <Lines n={9} className="mt-4" />
          <div className="mt-6 flex items-end justify-between">
            <div className="h-6 w-20 border-b border-black/40" style={{ fontFamily: "cursive" }} />
            <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#8a6b32]/60 text-[7px] font-bold uppercase text-[#8a6b32]/80">Stamp</div>
          </div>
        </div>
      )}
      <span className="absolute bottom-3 end-4 rounded bg-black/5 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wider text-black/40">Placeholder</span>
    </div>
  );
}

export function DocumentChecklist({ docs, customer }: { docs: DocumentItem[]; customer: Customer }) {
  const [open, setOpen] = useState<DocumentItem | null>(null);
  return (
    <>
      <ul className="space-y-1.5">
        {docs.map((d, i) => {
          const Icon = DOC_ICON[d.kind];
          return (
            <motion.li key={d.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <button onClick={() => setOpen(d)} className="group flex w-full items-center gap-3 rounded-lg border border-transparent px-2.5 py-2 text-start transition-colors hover:border-line/[0.07] hover:bg-line/[0.03]">
                <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-md", docTone[d.status].bg, docTone[d.status].text)}>
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-medium group-hover:text-gold">{d.label}</span>
                  <span className="block truncate font-mono text-[10.5px] text-muted">{d.reference}</span>
                </span>
                <DocBadge status={d.status} />
              </button>
            </motion.li>
          );
        })}
      </ul>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)} title={open?.label ?? ""} description={open ? `Uploaded ${fmtDateTime(open.updatedAt)}` : undefined} className="w-[min(600px,calc(100vw-24px))]">
        {open && (
          <div>
            <DocumentMock doc={open} customer={customer} />
            <div className="mt-5 flex items-center justify-between">
              <DocBadge status={open.status} />
              <span className="font-mono text-[11px] text-muted">{open.reference}</span>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
