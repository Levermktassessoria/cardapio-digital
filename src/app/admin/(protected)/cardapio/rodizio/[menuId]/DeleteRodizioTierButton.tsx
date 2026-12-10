"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteRodizioTier } from "@/lib/actions/menus";
import { ConfirmDialog, type ConfirmRequest } from "@/components/ConfirmDialog";

export function DeleteRodizioTierButton({ menuId, menuName }: { menuId: string; menuName: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);

  async function remove() {
    setPending(true);
    setError(null);
    try {
      await deleteRodizioTier(menuId);
      router.push("/admin/cardapio/rodizio");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível apagar o nível.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        onClick={() =>
          setConfirming({
            title: "Apagar nível de rodízio",
            message: `Apagar "${menuName}"? As peças continuam existindo como produtos (só perdem o vínculo com esse nível), e o produto de entrada, se algum apontava pra cá, fica sem nível vinculado.`,
            confirmLabel: "Apagar nível",
            danger: true,
            onConfirm: remove,
          })
        }
        disabled={pending}
        className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 disabled:opacity-60"
      >
        {pending ? "Apagando..." : "Apagar este nível"}
      </button>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} />
    </>
  );
}
