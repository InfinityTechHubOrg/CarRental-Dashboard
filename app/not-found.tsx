import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-28 text-center">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-line/10 bg-surface-2">
        <Compass className="h-6 w-6 text-gold" />
      </div>
      <h1 className="font-display text-2xl font-semibold tracking-tight">Off the map</h1>
      <p className="mt-2 max-w-sm text-[13.5px] text-muted">This page doesn&apos;t exist. Head back to the overview.</p>
      <Link href="/" className="mt-6 rounded-lg bg-gold px-4 py-2 text-[13px] font-medium text-[#17130C]">
        Back to overview
      </Link>
    </div>
  );
}
