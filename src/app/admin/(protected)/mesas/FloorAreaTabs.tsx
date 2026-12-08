"use client";

import { useState } from "react";
import { createFloorArea } from "@/lib/actions/floor-areas";

export type FloorAreaView = { id: string; name: string };

export function FloorAreaTabs({
  areas,
  activeAreaId,
  onSelect,
  onAreaCreated,
}: {
  areas: FloorAreaView[];
  activeAreaId: string | null;
  onSelect: (areaId: string | null) => void;
  onAreaCreated: (area: FloorAreaView) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setPending(true);
    setError(null);
    const result = await createFloorArea(name.trim());
    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }
    onAreaCreated(result.area);
    setName("");
    setAdding(false);
    setPending(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-b pb-2">
      <button
        onClick={() => onSelect(null)}
        className={`rounded-full px-3 py-1.5 text-sm font-medium ${
          activeAreaId === null ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-600"
        }`}
      >
        Sem área
      </button>
      {areas.map((area) => (
        <button
          key={area.id}
          onClick={() => onSelect(area.id)}
          className={`rounded-full px-3 py-1.5 text-sm font-medium ${
            activeAreaId === area.id ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-600"
          }`}
        >
          {area.name}
        </button>
      ))}
      {adding ? (
        <form onSubmit={submit} className="flex items-center gap-1">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome da área (ex: Terraço)"
            className="rounded-full border px-3 py-1.5 text-sm"
          />
          <button disabled={pending} className="rounded-full bg-neutral-900 px-3 py-1.5 text-sm text-white disabled:opacity-60">
            Criar
          </button>
          <button
            type="button"
            onClick={() => {
              setAdding(false);
              setError(null);
            }}
            className="rounded-full px-2 py-1.5 text-sm text-neutral-500"
          >
            Cancelar
          </button>
        </form>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="rounded-full border border-dashed px-3 py-1.5 text-sm text-neutral-500 hover:bg-neutral-50"
        >
          + Nova área
        </button>
      )}
      {error && <p className="w-full text-xs text-red-600">{error}</p>}
    </div>
  );
}
