"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FilterPill } from "@/components/ui/FilterPill";

function toDateStr(d: Date) {
  return d.toISOString().slice(0, 10);
}

function presetRange(daysAgo: number) {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - daysAgo);
  return { from: toDateStr(start), to: toDateStr(end) };
}

const PRESETS = [
  { label: "Hoje", daysAgo: 0 },
  { label: "Ontem até hoje", daysAgo: 1 },
  { label: "7 dias", daysAgo: 7 },
  { label: "30 dias", daysAgo: 30 },
];

export function DateRangeFilter() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const from = searchParams.get("from") ?? toDateStr(new Date());
  const to = searchParams.get("to") ?? from;

  function setRange(newFrom: string, newTo: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("from", newFrom);
    params.set("to", newTo);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface p-3">
      {PRESETS.map((p) => {
        const range = presetRange(p.daysAgo);
        // Só acende se bater EXATAMENTE com o preset — digitar uma data
        // manual que por acaso coincida também acende, de propósito (é
        // literalmente o mesmo intervalo, não faz sentido esconder isso).
        const selected = from === range.from && to === range.to;
        return (
          <FilterPill key={p.label} selected={selected} onClick={() => setRange(range.from, range.to)}>
            {p.label}
          </FilterPill>
        );
      })}
      <div className="flex items-center gap-1 text-xs text-text-muted">
        <input
          type="date"
          value={from}
          onChange={(e) => setRange(e.target.value, to)}
          className="rounded border border-border-input bg-surface px-2 py-1 text-text"
        />
        <span>até</span>
        <input
          type="date"
          value={to}
          onChange={(e) => setRange(from, e.target.value)}
          className="rounded border border-border-input bg-surface px-2 py-1 text-text"
        />
      </div>
    </div>
  );
}
