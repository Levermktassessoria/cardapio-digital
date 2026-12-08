"use client";

import { useState } from "react";
import type { FloorAreaView } from "./FloorAreaTabs";
import type { TableRow } from "./FloorPlanCanvas";
import { ORDER_STATUS_LABEL } from "./TableMarker";

type FilterKey = "TODAS" | "OCUPADAS" | "LIVRES" | "A_PEDIR" | "CHAMANDO" | "CONTA" | "PENDENTE";

const FILTERS: { key: FilterKey; label: string; test: (t: TableRow) => boolean }[] = [
  { key: "TODAS", label: "Todas", test: () => true },
  { key: "OCUPADAS", label: "Ocupadas", test: (t) => t.orderStatus === "OCUPADA" },
  { key: "LIVRES", label: "Livres", test: (t) => t.sessionStatus === "LIVRE" },
  { key: "A_PEDIR", label: "A pedir", test: (t) => t.orderStatus === "A_PEDIR" },
  { key: "CHAMANDO", label: "Chamando", test: (t) => !!t.callWaiterAt },
  { key: "CONTA", label: "Pedindo conta", test: (t) => !!t.requestBillAt },
  { key: "PENDENTE", label: "Pedindo acesso", test: (t) => t.sessionStatus === "PENDENTE" },
];

// Mapeia o slug usado no link do sino de notificação (?filtro=...) pra
// aba correspondente — só usado pra abrir na aba certa na primeira
// renderização, não fica sincronizado de volta pra URL depois.
const FILTER_FROM_QUERY: Record<string, FilterKey> = {
  pedindo_acesso: "PENDENTE",
  chamando: "CHAMANDO",
  conta: "CONTA",
};

function rowStatusLabel(t: TableRow) {
  if (t.sessionStatus === "PENDENTE") return "Pedindo acesso";
  return ORDER_STATUS_LABEL[t.orderStatus];
}

function rowStatusClass(t: TableRow) {
  if (t.sessionStatus === "PENDENTE") return "text-sky-700";
  if (t.orderStatus === "OCUPADA") return "text-red-700";
  if (t.orderStatus === "A_PEDIR") return "text-orange-700";
  return "text-green-700";
}

export function TableListPanel({
  tables,
  areas,
  initialFilter,
  onSelectTable,
  onCreateTable,
}: {
  tables: TableRow[];
  areas: FloorAreaView[];
  initialFilter?: string;
  onSelectTable: (tableId: string) => void;
  onCreateTable: (label: string, floorAreaId: string | null, shape: "ROUND" | "SQUARE") => Promise<void>;
}) {
  const [filter, setFilter] = useState<FilterKey>(FILTER_FROM_QUERY[initialFilter ?? ""] ?? "TODAS");
  const [creating, setCreating] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newAreaId, setNewAreaId] = useState<string>(areas[0]?.id ?? "");
  const [newShape, setNewShape] = useState<"ROUND" | "SQUARE">("ROUND");
  const [pending, setPending] = useState(false);

  const activeFilter = FILTERS.find((f) => f.key === filter) ?? FILTERS[0];
  const filtered = tables.filter(activeFilter.test);

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newLabel.trim();
    if (!trimmed) return;
    setPending(true);
    await onCreateTable(trimmed, newAreaId || null, newShape);
    setPending(false);
    setNewLabel("");
    setCreating(false);
  }

  return (
    <div className="flex h-[600px] flex-col rounded-xl border bg-white">
      <div className="flex flex-wrap gap-1.5 border-b p-3">
        {FILTERS.map((f) => {
          const count = tables.filter(f.test).length;
          return (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                filter === f.key ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-600"
              }`}
            >
              {f.label} {count > 0 && <span className="opacity-70">({count})</span>}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {filtered.length === 0 && (
          <p className="p-3 text-sm text-neutral-400">Nenhuma mesa nessa categoria.</p>
        )}
        <div className="space-y-1">
          {filtered.map((t) => (
            <button
              key={t.id}
              onClick={() => onSelectTable(t.id)}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-neutral-50"
            >
              <span className="font-medium text-neutral-800">{t.label}</span>
              <span className={`text-xs font-medium ${rowStatusClass(t)}`}>{rowStatusLabel(t)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="border-t p-3">
        {creating ? (
          <form onSubmit={submitCreate} className="space-y-2">
            <input
              autoFocus
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Nome da mesa (ex: Mesa 4)"
              className="w-full rounded-lg border px-2.5 py-1.5 text-sm"
            />
            <div className="flex gap-1.5">
              <select
                value={newAreaId}
                onChange={(e) => setNewAreaId(e.target.value)}
                className="flex-1 rounded-lg border px-2 py-1.5 text-sm"
              >
                {areas.length === 0 && <option value="">Sem área</option>}
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setNewShape("ROUND")}
                className={`rounded-lg border px-2.5 text-xs ${newShape === "ROUND" ? "border-neutral-900 bg-neutral-900 text-white" : "text-neutral-600"}`}
              >
                ⭕
              </button>
              <button
                type="button"
                onClick={() => setNewShape("SQUARE")}
                className={`rounded-lg border px-2.5 text-xs ${newShape === "SQUARE" ? "border-neutral-900 bg-neutral-900 text-white" : "text-neutral-600"}`}
              >
                ⬜
              </button>
            </div>
            <div className="flex gap-1.5">
              <button
                disabled={pending}
                className="flex-1 rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60"
              >
                Criar mesa
              </button>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="rounded-lg border px-3 py-1.5 text-sm text-neutral-500"
              >
                Cancelar
              </button>
            </div>
          </form>
        ) : (
          <button
            onClick={() => setCreating(true)}
            className="w-full rounded-lg border border-dashed px-3 py-1.5 text-sm text-neutral-500 hover:bg-neutral-50"
          >
            + Nova mesa
          </button>
        )}
      </div>
    </div>
  );
}
