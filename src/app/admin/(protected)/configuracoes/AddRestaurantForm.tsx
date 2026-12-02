"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addRestaurantToClient } from "@/lib/actions/super-admin";

export function AddRestaurantForm({ clientId }: { clientId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="text-xs font-medium text-neutral-500 hover:text-neutral-900"
      >
        + Adicionar restaurante a este cliente
      </button>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const res = await addRestaurantToClient(clientId, name);
    setPending(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setName("");
    setOpen(false);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      <input
        autoFocus
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nome do novo restaurante"
        className="rounded-lg border px-3 py-1.5 text-xs text-neutral-900"
      />
      <button
        disabled={pending}
        className="rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
      >
        {pending ? "..." : "Adicionar"}
      </button>
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="text-xs text-neutral-500"
      >
        Cancelar
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </form>
  );
}
