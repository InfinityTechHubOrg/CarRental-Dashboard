"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type Row,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronDown, ChevronsUpDown, LayoutGrid, Rows3, Search, SearchX, X } from "lucide-react";
import { useFleet, useReady } from "@/stores/fleet-store";
import { BRANCH_AR, BRANCHES, EMIRATES } from "@/lib/mock/constants";
import { fmtDate, fmtTime, formatAED, formatNumber } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { UaePlate } from "@/components/ui/uae-plate";
import { Flag } from "@/components/ui/flag";
import { Avatar, EmptyState, ProgressBar, Segmented, Skeleton } from "@/components/ui/primitives";
import { GlowCard } from "@/components/ui/glow-card";
import { DocumentsStack } from "./documents";
import { Flash, LiveBalance, LiveFines, LiveOverdue, LiveStatus } from "./live-cells";
import { RentalExpanded } from "./rental-expanded";
import { SummaryStrip } from "./summary-strip";
import { useRentalRows, useRentalSummary, type RentalRow } from "./use-rental-rows";
import type { Emirate, RentalStatus } from "@/types";

type StatusFilter = "all" | RentalStatus;

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "due-soon", label: "Due soon" },
  { value: "overdue", label: "Overdue" },
  { value: "completed", label: "Completed" },
];

const STATUS_ORDER: Record<RentalStatus, number> = { overdue: 0, "due-soon": 1, active: 2, completed: 3 };

function PlateLink({ row }: { row: RentalRow }) {
  return (
    <Link href={`/vehicles/${row.vehicle.id}`} onClick={(e) => e.stopPropagation()} className="inline-flex rounded transition-transform hover:scale-[1.04]" aria-label={`Open vehicle ${row.vehicle.plate.code} ${row.vehicle.plate.number}`}>
      <motion.span layoutId={`plate-${row.vehicle.id}`} className="inline-flex">
        <UaePlate {...row.vehicle.plate} size="sm" />
      </motion.span>
    </Link>
  );
}

function SortIcon({ dir }: { dir: false | "asc" | "desc" }) {
  if (dir === "asc") return <ArrowUp className="h-3 w-3 text-gold" />;
  if (dir === "desc") return <ArrowDown className="h-3 w-3 text-gold" />;
  return <ChevronsUpDown className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-60" />;
}

const columns: ColumnDef<RentalRow>[] = [
  {
    id: "expand",
    header: () => <span className="sr-only">Expand</span>,
    cell: ({ row }) => (
      <motion.span animate={{ rotate: row.getIsExpanded() ? 180 : 0 }} className="inline-flex text-muted">
        <ChevronDown className="h-4 w-4" />
      </motion.span>
    ),
    enableSorting: false,
    size: 36,
  },
  { id: "plate", header: "Plate", accessorFn: (r) => r.vehicle.plate.number, cell: ({ row }) => <PlateLink row={row.original} /> },
  {
    id: "vehicle",
    header: "Vehicle",
    accessorFn: (r) => r.vehicle.name,
    cell: ({ row }) => (
      <div className="min-w-[130px]">
        <p className="truncate text-[12.5px] font-medium">{row.original.vehicle.name}</p>
        <p className="text-[11px] text-muted">{row.original.vehicle.category}</p>
      </div>
    ),
  },
  {
    id: "customer",
    header: "Customer",
    accessorFn: (r) => r.customer.name,
    cell: ({ row }) => {
      const c = row.original.customer;
      return (
        <div className="flex min-w-[170px] items-center gap-2.5">
          <Avatar name={c.name} />
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-medium">{c.name}</p>
            <div className="flex items-center gap-1.5">
              <Flag code={c.countryCode} title={c.nationality} />
              <span className="text-[10.5px] text-subtle">{c.licenceType === "GCC" ? "GCC visitor" : c.type === "resident" ? "Resident" : "Tourist"}</span>
              {c.vip && <span className="rounded-full border border-gold/30 bg-gold/10 px-1.5 text-[9.5px] font-semibold tracking-wide text-gold">VIP</span>}
            </div>
          </div>
        </div>
      );
    },
  },
  {
    id: "start",
    header: "Start",
    accessorKey: "startAt",
    cell: ({ row }) => (
      <div className="whitespace-nowrap text-[12px]">
        <p>{fmtDate(row.original.startAt)}</p>
        <p className="text-[11px] text-muted">{fmtTime(row.original.startAt)}</p>
      </div>
    ),
  },
  {
    id: "due",
    header: "Return due",
    accessorKey: "dueAt",
    cell: ({ row }) => (
      <div className="whitespace-nowrap text-[12px]">
        <p className={cn(row.original.status === "overdue" && "text-crimson", row.original.status === "due-soon" && "text-amber")}>{fmtDate(row.original.dueAt)}</p>
        <p className="text-[11px] text-muted">{fmtTime(row.original.dueAt)}</p>
      </div>
    ),
  },
  {
    id: "days",
    header: "Days rented",
    accessorKey: "days",
    cell: ({ row }) => {
      const r = row.original;
      return (
        <div className="w-[110px]">
          <p className="num text-[12px]">
            <span className="font-mono font-medium">{r.days}</span> <span className="text-muted">of {r.rental.bookedDays} days</span>
          </p>
          <ProgressBar value={r.status === "overdue" ? 1 : r.progress} tone={r.status === "overdue" ? "crimson" : r.status === "due-soon" ? "amber" : r.status === "completed" ? "teal" : "gold"} className="mt-1.5" />
        </div>
      );
    },
  },
  { id: "rate", header: "Daily rate", accessorKey: "dailyRate", cell: ({ getValue }) => <span className="num font-mono text-[12px] text-muted">{formatNumber(getValue<number>())}</span> },
  {
    id: "paid",
    header: "Amount paid",
    accessorKey: "paid",
    cell: ({ getValue }) => (
      <Flash value={getValue<number>()} className="num whitespace-nowrap font-mono text-[12px] text-teal">
        {formatAED(getValue<number>())}
      </Flash>
    ),
  },
  { id: "balance", header: "Balance", accessorKey: "balance", cell: ({ row }) => <span className="whitespace-nowrap"><LiveBalance rental={row.original.rental} /></span> },
  { id: "deposit", header: "Deposit", accessorKey: "deposit", cell: ({ getValue }) => <span className="num whitespace-nowrap font-mono text-[12px] text-muted">{formatAED(getValue<number>(), false)}</span> },
  { id: "docs", header: "Documents", accessorKey: "docScore", cell: ({ row }) => <DocumentsStack docs={row.original.rental.documents} /> },
  { id: "fines", header: "Fines", accessorKey: "fineTotal", cell: ({ row }) => <span className="whitespace-nowrap"><LiveFines rental={row.original.rental} /></span> },
  { id: "overdue", header: "Overdue", accessorKey: "overdue", cell: ({ row }) => <span className="whitespace-nowrap"><LiveOverdue rental={row.original.rental} /></span> },
  { id: "status", header: "Status", accessorFn: (r) => STATUS_ORDER[r.status], cell: ({ row }) => <LiveStatus rental={row.original.rental} /> },
];

const TableRow = memo(function TableRow({ row, expanded, onToggle, index }: { row: Row<RentalRow>; expanded: boolean; onToggle: () => void; index: number }) {
  const ref = useRef<HTMLTableRowElement>(null);
  const flashAt = useFleet((s) => (s.lastFine?.rentalId === row.id ? s.lastFine.at : 0));
  useEffect(() => {
    if (!flashAt || !ref.current) return;
    const el = ref.current;
    el.classList.remove("animate-flash-row");
    void el.offsetWidth;
    el.classList.add("animate-flash-row");
  }, [flashAt]);

  return (
    <>
      <motion.tr
        ref={ref}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: Math.min(index, 16) * 0.035, duration: 0.3, ease: "easeOut" }}
        onClick={onToggle}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onToggle())}
        tabIndex={0}
        aria-expanded={expanded}
        className={cn("group cursor-pointer border-b border-line/[0.05] transition-colors hover:bg-line/[0.025] focus-visible:bg-line/[0.04] focus-visible:outline-none", expanded && "bg-line/[0.03]")}
      >
        {row.getVisibleCells().map((cell) => (
          <td key={cell.id} className="px-3 py-3 align-middle first:ps-4 last:pe-4">
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </td>
        ))}
      </motion.tr>
      <tr>
        <td colSpan={columns.length} className="p-0">
          <AnimatePresence initial={false}>
            {expanded && (
              <motion.div
                key="exp"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 32 }}
                className="overflow-hidden border-b border-line/[0.06] bg-background/40"
              >
                <RentalExpanded rental={row.original.rental} />
              </motion.div>
            )}
          </AnimatePresence>
        </td>
      </tr>
    </>
  );
});

function RentalsTable({ rows }: { rows: RentalRow[] }) {
  const [sorting, setSorting] = useState<SortingState>([{ id: "status", desc: false }]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, expanded },
    onSortingChange: setSorting,
    getRowId: (r) => r.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="glass overflow-hidden rounded-2xl">
      <div className="max-h-[calc(100vh-300px)] min-h-[320px] overflow-auto scrollbar-thin">
        <table className="w-full min-w-[1560px] border-collapse text-start">
          <thead className="sticky top-0 z-10 bg-surface/95 backdrop-blur">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="border-b border-line/[0.07]">
                {hg.headers.map((h) => (
                  <th key={h.id} scope="col" className="px-3 py-3 text-start text-[11px] font-medium uppercase tracking-[0.1em] text-muted first:ps-4 last:pe-4" aria-sort={h.column.getIsSorted() === "asc" ? "ascending" : h.column.getIsSorted() === "desc" ? "descending" : undefined}>
                    {h.column.getCanSort() ? (
                      <button onClick={h.column.getToggleSortingHandler()} className="group inline-flex items-center gap-1.5 whitespace-nowrap uppercase hover:text-foreground">
                        {flexRender(h.column.columnDef.header, h.getContext())}
                        <SortIcon dir={h.column.getIsSorted()} />
                      </button>
                    ) : (
                      flexRender(h.column.columnDef.header, h.getContext())
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row, i) => (
              <TableRow key={row.id} row={row} index={i} expanded={!!expanded[row.id]} onToggle={() => setExpanded((e) => ({ ...e, [row.id]: !e[row.id] }))} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const RentalCard = memo(function RentalCard({ r, index }: { r: RentalRow; index: number }) {
  return (
    <GlowCard glow={r.status === "overdue" ? "crimson" : "gold"} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 12) * 0.04 }} className={cn("p-5", r.status === "overdue" && "border-crimson/25")}>
      <div className="flex items-start justify-between gap-3">
        <PlateLink row={r} />
        <LiveStatus rental={r.rental} />
      </div>
      <p className="mt-3 text-[14px] font-semibold">{r.vehicle.name}</p>
      <p className="font-mono text-[11px] text-subtle">{r.rental.contractNo}</p>
      <div className="mt-4 flex items-center gap-2.5">
        <Avatar name={r.customer.name} />
        <div className="min-w-0">
          <p className="truncate text-[12.5px] font-medium">{r.customer.name}</p>
          <Flag code={r.customer.countryCode} title={r.customer.nationality} />
        </div>
        <div className="ms-auto">
          <DocumentsStack docs={r.rental.documents} />
        </div>
      </div>
      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
          <span className="text-muted">
            <span className="num font-mono text-foreground">{r.days}</span> of {r.rental.bookedDays} days
          </span>
          <LiveOverdue rental={r.rental} />
        </div>
        <ProgressBar value={r.status === "overdue" ? 1 : r.progress} tone={r.status === "overdue" ? "crimson" : r.status === "due-soon" ? "amber" : "gold"} />
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line/[0.06] pt-4 text-[11px]">
        <div>
          <dt className="text-muted">Paid</dt>
          <dd className="num mt-0.5 font-mono text-[12px] text-teal">{formatAED(r.paid, false)}</dd>
        </div>
        <div>
          <dt className="text-muted">Balance</dt>
          <dd className="mt-0.5"><LiveBalance rental={r.rental} /></dd>
        </div>
        <div>
          <dt className="text-muted">Fines</dt>
          <dd className="mt-0.5"><LiveFines rental={r.rental} /></dd>
        </div>
      </dl>
    </GlowCard>
  );
});

function Select<T extends string>({ value, onChange, label, options }: { value: T; onChange: (v: T) => void; label: string; options: { value: T; label: string }[] }) {
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="h-9 appearance-none rounded-lg border border-line/[0.08] bg-line/[0.02] pe-8 ps-3 text-[12.5px] outline-none transition-colors hover:border-line/15 focus:border-gold/50">
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-surface">
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute end-2.5 h-3.5 w-3.5 text-muted" />
    </label>
  );
}

export function RentalsView() {
  const ready = useReady();
  const params = useSearchParams();
  const rows = useRentalRows();
  const summary = useRentalSummary(rows);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [emirate, setEmirate] = useState<"all" | Emirate>("all");
  const [branch, setBranch] = useState<string>("all");
  const [q, setQ] = useState(params.get("q") ?? "");
  const [view, setView] = useState<"table" | "cards">("table");

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase().replace(/\s+/g, " ");
    return rows.filter((r) => {
      if (status !== "all" && r.status !== status) return false;
      if (emirate !== "all" && r.emirate !== emirate) return false;
      if (branch !== "all" && r.branch !== branch) return false;
      if (needle) {
        const hay = `${r.vehicle.plate.code} ${r.vehicle.plate.number} ${r.vehicle.plate.code}${r.vehicle.plate.number} ${r.customer.name} ${r.rental.contractNo} ${r.vehicle.name}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [rows, status, emirate, branch, q]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: rows.length };
    for (const r of rows) c[r.status] = (c[r.status] ?? 0) + 1;
    return c;
  }, [rows]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Contracts</p>
          <h1 className="mt-2 font-display text-[28px] font-semibold tracking-tight md:text-[34px]">Rentals</h1>
        </div>
        <Segmented
          id="rentals-view"
          size="md"
          value={view}
          onChange={setView}
          options={[
            { value: "table", label: <><Rows3 className="h-3.5 w-3.5" /> Table</> },
            { value: "cards", label: <><LayoutGrid className="h-3.5 w-3.5" /> Cards</> },
          ]}
        />
      </header>

      {!ready ? (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-[104px]" />
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-[480px]" />
        </div>
      ) : (
        <>
          <SummaryStrip s={summary} />

          <div className="flex flex-wrap items-center gap-3">
            <Segmented<StatusFilter>
              id="status-filter"
              value={status}
              onChange={setStatus}
              size="md"
              className="max-w-full overflow-x-auto"
              options={STATUS_OPTIONS.map((o) => ({
                value: o.value,
                label: (
                  <>
                    {o.label}
                    <span className={cn("num font-mono text-[10px]", o.value === "overdue" && counts.overdue ? "text-crimson" : "text-subtle")}>{counts[o.value] ?? 0}</span>
                  </>
                ),
              }))}
            />
            <Select value={emirate} onChange={setEmirate} label="Emirate" options={[{ value: "all", label: "All emirates" }, ...(Object.keys(EMIRATES) as Emirate[]).map((e) => ({ value: e, label: EMIRATES[e].en.replace(/\b\w+/g, (w) => w[0] + w.slice(1).toLowerCase()) }))]} />
            <Select value={branch} onChange={setBranch} label="Branch" options={[{ value: "all", label: "All branches" }, ...BRANCHES.map((b) => ({ value: b, label: `${b} · ${BRANCH_AR[b]}` }))]} />
            <div className="relative ms-auto w-full sm:w-[300px]">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Plate, customer or contract no."
                aria-label="Search rentals"
                className="h-9 w-full rounded-lg border border-line/[0.08] bg-line/[0.02] pe-8 ps-9 text-[12.5px] outline-none transition-colors placeholder:text-subtle focus:border-gold/50"
              />
              {q && (
                <button onClick={() => setQ("")} className="absolute end-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-foreground" aria-label="Clear search">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="glass rounded-2xl">
              <EmptyState icon={SearchX} title="No rentals match" body="Try clearing filters or searching by plate digits, e.g. “41027”." className="py-16" />
            </div>
          ) : view === "table" ? (
            <RentalsTable rows={filtered} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {filtered
                .slice()
                .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status])
                .map((r, i) => (
                  <RentalCard key={r.id} r={r} index={i} />
                ))}
            </div>
          )}
          <p className="text-center text-[11px] text-subtle">Click a row to expand documents, itemised fines, payments and live location. Click a plate to open the vehicle.</p>
        </>
      )}
    </div>
  );
}
