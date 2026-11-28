"use client";

import { useState } from "react";
import { createMenuItem } from "@/lib/actions/menu";

export function AddItemForm({ categoryId }: { categoryId: string }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [priceEuros, setPriceEuros] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !priceEuros.trim()) return;
    setPending(true);
    await createMenuItem({ categoryId, name: name.trim(), description, priceEuros });
    setName("");
    setDescription("");
    setPriceEuros("");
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
      <button
        disabled={pending}
        className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        Adicionar prato
      </button>
    </form>
  );
}
