"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createMenu } from "@/lib/actions/menus";
import { ConfirmDialog, type ConfirmRequest } from "@/components/ConfirmDialog";

export function NovoCardapioForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);

  function askCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError("Digite um nome com pelo menos 2 letras.");
      return;
    }
    setError(null);
    setConfirming({
      title: "Criar cardápio",
      message: `Criar o cardápio "${trimmed}"?`,
      confirmLabel: "Criar",
      onConfirm: create,
    });
  }

  async function create() {
    setPending(true);
    try {
      const menuId = await createMenu(name);
      router.push(`/admin/cardapio/${menuId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível criar o cardápio.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <form onSubmit={askCreate} className="space-y-3 rounded-xl border bg-white p-4">
        <div>
          <label className="mb-1 block text-sm text-neutral-600">Nome do cardápio</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ex: Rodízio"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          disabled={pending}
          className="w-full rounded-lg bg-neutral-900 py-2.5 text-sm font-medium text-white disabled:opacity-60"
        >
          {pending ? "Criando..." : "Criar cardápio"}
        </button>
      </form>
      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} />
    </>
  );
}
