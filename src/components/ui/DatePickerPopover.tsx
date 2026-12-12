"use client";

import { useEffect, useRef, useState } from "react";
import { Calendar } from "lucide-react";
import { FilterPill } from "@/components/ui/FilterPill";
import { DATE_PRESETS, presetRange } from "@/lib/date-presets";

// Seletor de data compacto pra um card específico — mesmo visual de
// presets do DateRangeFilter da página, só que vive num popover e nunca
// mexe na URL. `isOverridden` acende o ícone em laranja e mostra o botão
// de voltar a seguir o período da página.
export function DatePickerPopover({
  from,
  to,
  onChange,
  isOverridden,
  onFollowPage,
}: {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
  isOverridden: boolean;
  onFollowPage: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Escolher período deste card"
        className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
          isOverridden
            ? "border-transparent bg-accent-gradient text-on-accent"
            : "border-border text-text-muted hover:bg-bg"
        }`}
      >
        <Calendar size={13} />
      </button>

      {open && (
        <div className="absolute right-0 top-9 z-20 w-64 rounded-xl border border-border bg-surface p-3 shadow-pop">
          <div className="flex flex-wrap gap-1.5">
            {DATE_PRESETS.map((p) => {
              const range = presetRange(p.daysAgo);
              const selected = from === range.from && to === range.to;
              return (
                <FilterPill
                  key={p.label}
                  selected={selected}
                  onClick={() => {
                    onChange(range.from, range.to);
                    setOpen(false);
                  }}
                >
                  {p.label}
                </FilterPill>
              );
            })}
          </div>
          <div className="mt-2 flex items-center gap-1 text-xs text-text-muted">
            <input
              type="date"
              value={from}
              onChange={(e) => onChange(e.target.value, to)}
              className="w-full rounded border border-border-input bg-surface px-1.5 py-1 text-text"
            />
            <span>até</span>
            <input
              type="date"
              value={to}
              onChange={(e) => onChange(from, e.target.value)}
              className="w-full rounded border border-border-input bg-surface px-1.5 py-1 text-text"
            />
          </div>
          {isOverridden && (
            <button
              type="button"
              onClick={() => {
                onFollowPage();
                setOpen(false);
              }}
              className="mt-2 w-full rounded-lg border border-border px-2 py-1.5 text-xs font-medium text-text hover:bg-bg"
            >
              Voltar a seguir o período da página
            </button>
          )}
        </div>
      )}
    </div>
  );
}
