"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  updateRodizioEnabled,
  createRodizioTier,
  deleteRodizioTier,
} from "@/lib/actions/menus";
import { ConfirmDialog, type ConfirmRequest } from "@/components/ConfirmDialog";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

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
      const result = await createRodizioTier(trimmed);
      setPending(false);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push(`/admin/cardapio/rodizio/${result.menuId}`);
    }
  }

  async function removeTier(tierId: string) {
    setDeletingId(tierId);
    const result = await deleteRodizioTier(tierId);
    setDeletingId(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  return (
    <div className="max-w-lg space-y-6">
      <div className="rounded-xl border border-border bg-surface p-4">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => (e.target.checked ? askEnable() : disable())}
          />
          <span className="text-sm font-medium text-text">Ativar Rodízio Japonês</span>
        </label>
        <p className="mt-1 text-xs text-text-muted">
          Desligar não apaga nada — só esconde a criação de novos níveis e impede que o produto de
          entrada libere o cardápio de peças.
        </p>
      </div>

      {enabled && (
        <>
          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-text">Níveis de rodízio</h2>
            {tiers.length === 0 && (
              <p className="text-sm text-text-muted">Nenhum nível criado ainda.</p>
            )}
            {tiers.map((tier) => (
              <div key={tier.id} className="flex items-center justify-between rounded-lg border border-border bg-surface p-3">
                <a href={`/admin/cardapio/rodizio/${tier.id}`} className="text-sm font-medium text-text hover:underline">
                  {tier.name}
                </a>
                <button
                  onClick={() => removeTier(tier.id)}
                  disabled={deletingId === tier.id}
                  className="text-xs text-danger hover:underline disabled:opacity-60"
                >
                  {deletingId === tier.id ? "Apagando..." : "Apagar"}
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={askCreateTier} className="space-y-3 rounded-xl border border-border bg-surface p-4">
            <Input
              label="Novo nível"
              value={newTierName}
              onChange={(e) => setNewTierName(e.target.value)}
              placeholder="ex: Rodízio Premium"
            />
            <Button type="submit" loading={pending} className="w-full">
              {pending ? "Criando..." : "Criar nível"}
            </Button>
          </form>
        </>
      )}

      {error && <p className="text-sm text-danger">{error}</p>}
      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} />
    </div>
  );
}
