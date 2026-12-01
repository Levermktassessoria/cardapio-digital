"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createRestaurantTenant, type CreateClientResult } from "@/lib/actions/super-admin";

export function ClientesForm() {
  const router = useRouter();
  const [restaurantName, setRestaurantName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<CreateClientResult | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setResult(null);
    const res = await createRestaurantTenant({ restaurantName, ownerEmail, ownerPassword });
    setPending(false);
    setResult(res);
    if (res.ok) {
      setRestaurantName("");
      setOwnerEmail("");
      setOwnerPassword("");
      router.refresh();
    }
  }

  if (result?.ok) {
    return (
      <div className="space-y-3 rounded-xl border bg-white p-6 text-sm text-neutral-900">
        <p className="font-medium text-green-700">Cliente criado! Mande isto pra ele:</p>
        <div>
          <p className="text-neutral-600">Link do painel (login que ele já tem):</p>
          <p className="break-all font-mono text-xs text-neutral-900">{result.loginUrl}</p>
        </div>
        <div>
          <p className="text-neutral-600">Cardápio (mesas são geradas por ele em Mesas/QR codes):</p>
          <p className="break-all font-mono text-xs text-neutral-900">{result.menuUrl}</p>
        </div>
        <div>
          <p className="text-neutral-600">Tela da cozinha:</p>
          <p className="break-all font-mono text-xs text-neutral-900">{result.kitchenUrl}</p>
        </div>
        <button
          onClick={() => setResult(null)}
          className="mt-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white"
        >
          Cadastrar outro cliente
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border bg-white p-6">
      <div>
        <label className="mb-1 block text-sm text-neutral-600">Nome do restaurante</label>
        <input
          required
          value={restaurantName}
          onChange={(e) => setRestaurantName(e.target.value)}
          className="w-full rounded-lg border px-3 py-2 text-sm text-neutral-900"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm text-neutral-600">Email do dono (login dele)</label>
        <input
          type="email"
          required
          value={ownerEmail}
          onChange={(e) => setOwnerEmail(e.target.value)}
          className="w-full rounded-lg border px-3 py-2 text-sm text-neutral-900"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm text-neutral-600">Password do dono</label>
        <input
          type="text"
          required
          minLength={6}
          value={ownerPassword}
          onChange={(e) => setOwnerPassword(e.target.value)}
          className="w-full rounded-lg border px-3 py-2 text-sm text-neutral-900"
        />
      </div>
      {result && !result.ok && <p className="text-sm text-red-600">{result.error}</p>}
      <button
        disabled={pending}
        className="w-full rounded-lg bg-neutral-900 py-2 font-medium text-white disabled:opacity-60"
      >
        {pending ? "Criando..." : "Criar cliente"}
      </button>
    </form>
  );
}
