"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteMenu } from "@/lib/actions/menus";
import { ConfirmDialog, type ConfirmRequest } from "@/components/ConfirmDialog";

export function DeleteMenuButton({ menuId, menuName }: { menuId: string; menuName: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);

  async function remove() {
    setPending(true);
    setError(null);
    try {
      await deleteMenu(menuId);
      router.push("/admin/cardapio");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível apagar o cardápio.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        onClick={() =>
          setConfirming({
            title: "Apagar cardápio",
            message: `Apagar "${menuName}"? Produto que só está nesse cardápio é apagado de verdade; produto que também está em outro cardápio continua existindo lá.`,
            confirmLabel: "Apagar cardápio",
            danger: true,
            onConfirm: remove,
          })
        }
        disabled={pending}
        className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 disabled:opacity-60"
      >
        {pending ? "Apagando..." : "Apagar este cardápio"}
      </button>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} />
    </>
  );
}
