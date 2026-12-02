"use client";

import { useState } from "react";
import { createMenuItem } from "@/lib/actions/menu";

export function AddItemForm({
  categoryId,
  environments,
}: {
  categoryId: string;
  environments: { id: string; name: string }[];
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [priceEuros, setPriceEuros] = useState("");
  const [prepTimeMinutes, setPrepTimeMinutes] = useState("15");
  const [environmentId, setEnvironmentId] = useState(environments[0]?.id ?? "");
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !priceEuros.trim() || !environmentId) return;
    setPending(true);
    await createMenuItem({ categoryId, name: name.trim(), description, priceEuros, prepTimeMinutes, environmentId });
    setName("");
    setDescription("");
    setPriceEuros("");
    setPrepTimeMinutes("15");
    setPending(false);
  }

  return (
    <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-2 border-t pt-3">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nome do prato"
        className="min-w-[160px] flex-1 rounded-lg border px-3 py-2 text-sm"
      />
      <input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Descrição (opcional)"
        className="min-w-[160px] flex-1 rounded-lg border px-3 py-2 text-sm"
      />
      <input
        value={priceEuros}
        onChange={(e) => setPriceEuros(e.target.value)}
        placeholder="Preço (€)"
        className="w-24 rounded-lg border px-3 py-2 text-sm"
      />
      <div className="flex flex-col">
        <input
          type="number"
          min={0}
          value={prepTimeMinutes}
          onChange={(e) => setPrepTimeMinutes(e.target.value)}
          title="Tempo de preparo em minutos (0 = sem controle, ex: bebidas)"
          className="w-24 rounded-lg border px-3 py-2 text-sm"
        />
        <span className="mt-0.5 text-[10px] text-neutral-400">min. preparo (0 = bebida)</span>
      </div>
      <div className="flex flex-col">
        <select
          value={environmentId}
          onChange={(e) => setEnvironmentId(e.target.value)}
          className="rounded-lg border px-3 py-2 text-sm"
        >
          {environments.map((env) => (
            <option key={env.id} value={env.id}>
              {env.name}
            </option>
          ))}
        </select>
        <span className="mt-0.5 text-[10px] text-neutral-400">vai pra</span>
      </div>
      <button
        disabled={pending}
        className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        Adicionar prato
      </button>
    </form>
  );
}
