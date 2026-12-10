"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  updateRodizioEnabled,
  createRodizioTier,
  deleteRodizioTier,
} from "@/lib/actions/menus";
import { ConfirmDialog, type ConfirmRequest } from "@/components/ConfirmDialog";

type TierRow = { id: string; name: string };

export function RodizioSettingsClient({
  initialEnabled,
  tiers,
}: {
  initialEnabled: boolean;
  tiers: TierRow[];
}) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);
  const [newTierName, setNewTierName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function askEnable() {
    setConfirming({
      title: "Ativar Rodízio Japonês",
      message:
        'Só ative se o seu restaurante for japonês e trabalhar com rodízio — isso muda o comportamento de produtos marcados como "entrada" de um nível.',
      confirmLabel: "Ativar",
      onConfirm: async () => {
        setEnabled(true);
        await updateRodizioEnabled(true);
        router.refresh();
      },
    });
  }

  async function disable() {
    setEnabled(false);
    await updateRodizioEnabled(false);
    router.refresh();
  }

  function askCreateTier(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newTierName.trim();
    if (trimmed.length < 2) {
      setError("Digite um nome com pelo menos 2 letras.");
      return;
    }
    setError(null);
    setConfirming({
      title: "Criar nível de rodízio",
      message: `Criar o nível "${trimmed}"? Depois você cria o produto de entrada (preço, foto) normalmente no Salão e vincula a ele.`,
      confirmLabel: "Criar",
      onConfirm: createTier,
    });

    async function createTier() {
      setPending(true);
      try {
        const menuId = await createRodizioTier(trimmed);
        router.push(`/admin/cardapio/rodizio/${menuId}`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Não foi possível criar o nível.");
      } finally {
        setPending(false);
      }
    }
  }

  async function removeTier(tierId: string) {
    setDeletingId(tierId);
    try {
      await deleteRodizioTier(tierId);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível apagar o nível.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="max-w-lg space-y-6">
      <div className="rounded-xl border bg-white p-4">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => (e.target.checked ? askEnable() : disable())}
          />
          <span className="text-sm font-medium text-neutral-900">Ativar Rodízio Japonês</span>
        </label>
        <p className="mt-1 text-xs text-neutral-500">
          Desligar não apaga nada — só esconde a criação de novos níveis e impede que o produto de
          entrada libere o cardápio de peças.
        </p>
      </div>

      {enabled && (
        <>
          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-neutral-900">Níveis de rodízio</h2>
            {tiers.length === 0 && (
              <p className="text-sm text-neutral-500">Nenhum nível criado ainda.</p>
            )}
            {tiers.map((tier) => (
              <div key={tier.id} className="flex items-center justify-between rounded-lg border bg-white p-3">
                <a href={`/admin/cardapio/rodizio/${tier.id}`} className="text-sm font-medium text-neutral-900 hover:underline">
                  {tier.name}
                </a>
                <button
                  onClick={() => removeTier(tier.id)}
                  disabled={deletingId === tier.id}
                  className="text-xs text-red-600 hover:underline disabled:opacity-60"
                >
                  {deletingId === tier.id ? "Apagando..." : "Apagar"}
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={askCreateTier} className="space-y-3 rounded-xl border bg-white p-4">
            <div>
              <label className="mb-1 block text-sm text-neutral-600">Novo nível</label>
              <input
                value={newTierName}
                onChange={(e) => setNewTierName(e.target.value)}
                placeholder="ex: Rodízio Premium"
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <button
              disabled={pending}
              className="w-full rounded-lg bg-neutral-900 py-2.5 text-sm font-medium text-white disabled:opacity-60"
            >
              {pending ? "Criando..." : "Criar nível"}
            </button>
          </form>
        </>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} />
    </div>
  );
}
