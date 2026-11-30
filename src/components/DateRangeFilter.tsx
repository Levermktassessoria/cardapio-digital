"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

function toDateStr(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function DateRangeFilter({ brandColor }: { brandColor?: string }) {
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

  function preset(daysAgo: number) {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - daysAgo);
    setRange(toDateStr(start), toDateStr(end));
  }

  const activeStyle = brandColor
    ? { backgroundColor: brandColor, borderColor: brandColor, color: "white" }
    : { backgroundColor: "#171717", borderColor: "#171717", color: "white" };

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-white p-3">
      <button onClick={() => preset(0)} className="rounded-full border px-3 py-1 text-xs font-medium text-neutral-600">
        Hoje
      </button>
      <button onClick={() => preset(1)} className="rounded-full border px-3 py-1 text-xs font-medium text-neutral-600">
        Ontem até hoje
      </button>
      <button onClick={() => preset(7)} className="rounded-full border px-3 py-1 text-xs font-medium text-neutral-600">
        7 dias
      </button>
      <button onClick={() => preset(30)} className="rounded-full border px-3 py-1 text-xs font-medium text-neutral-600">
        30 dias
      </button>
      <div className="flex items-center gap-1 text-xs text-neutral-500">
        <input
          type="date"
          value={from}
          onChange={(e) => setRange(e.target.value, to)}
          className="rounded border px-2 py-1"
        />
        <span>até</span>
        <input
          type="date"
          value={to}
          onChange={(e) => setRange(from, e.target.value)}
          className="rounded border px-2 py-1"
        />
      </div>
      <span
        className="ml-auto rounded-full px-2 py-1 text-xs font-medium"
        style={from === to && from === toDateStr(new Date()) ? activeStyle : { color: "#737373" }}
      >
        {from === to ? from : `${from} → ${to}`}
      </span>
    </div>
  );
}
