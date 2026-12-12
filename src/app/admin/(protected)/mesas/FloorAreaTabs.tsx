"use client";

import { useState } from "react";
import { createFloorArea } from "@/lib/actions/floor-areas";
import { FilterPill } from "@/components/ui/FilterPill";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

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
    <div className="flex flex-wrap items-center gap-2 border-b border-border pb-2">
      <FilterPill selected={activeAreaId === null} onClick={() => onSelect(null)}>
        Sem área
      </FilterPill>
      {areas.map((area) => (
        <FilterPill key={area.id} selected={activeAreaId === area.id} onClick={() => onSelect(area.id)}>
          {area.name}
        </FilterPill>
      ))}
      {adding ? (
        <form onSubmit={submit} className="flex items-center gap-1">
          <Input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome da área (ex: Terraço)"
            className="rounded-full"
          />
          <Button type="submit" size="sm" loading={pending}>
            Criar
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setAdding(false);
              setError(null);
            }}
          >
            Cancelar
          </Button>
        </form>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="rounded-full border border-dashed border-border px-3 py-1.5 text-sm text-text-muted hover:bg-bg"
        >
          + Nova área
        </button>
      )}
      {error && <p className="w-full text-xs text-danger">{error}</p>}
    </div>
  );
}
