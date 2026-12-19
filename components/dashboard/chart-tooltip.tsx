"use client";

import { formatAED } from "@/lib/formatters";

interface Row {
  label: string;
  value: number;
  color: string;
}

export function ChartTooltipCard({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <div className="glass min-w-[180px] rounded-lg !bg-surface/95 px-3 py-2.5 text-[12px]">
      <p className="mb-1.5 font-medium">{title}</p>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2 py-0.5">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: r.color }} />
          <span className="text-muted">{r.label}</span>
          <span className="num ms-auto font-mono">{formatAED(r.value, false)}</span>
        </div>
      ))}
    </div>
  );
}
