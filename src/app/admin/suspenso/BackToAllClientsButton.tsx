"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

// Só aparece pro super admin — é quem consegue cair aqui sem ter como sair
// de outro jeito (ex.: selecionou um restaurante que foi pausado logo
// depois, ou tinha selecionado antes do filtro existir). Dono/funcionário
// pausado não tem outro restaurante pra ir, então só resta mesmo sair.
export function BackToAllClientsButton() {
  const { update } = useSession();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function goBack() {
    startTransition(async () => {
      await update({ action: "switch_restaurant", restaurantId: null });
      router.push("/admin");
      router.refresh();
    });
  }

  return (
    <button
      onClick={goBack}
      disabled={pending}
      className="rounded-lg border px-3 py-1.5 text-sm text-neutral-600 hover:bg-neutral-100 disabled:opacity-60"
    >
      {pending ? "Voltando..." : "← Voltar pra todos os clientes"}
    </button>
  );
}
