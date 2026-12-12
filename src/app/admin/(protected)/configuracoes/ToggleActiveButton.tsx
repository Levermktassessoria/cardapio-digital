"use client";

import { useState, useTransition } from "react";
import { setClientActive, setRestaurantActive } from "@/lib/actions/super-admin";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export function ToggleActiveButton({
  kind,
  id,
  name,
  isActive,
}: {
  kind: "client" | "restaurant";
  id: string;
  name: string;
  isActive: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  function confirmToggle() {
    startTransition(async () => {
      if (kind === "client") {
        await setClientActive(id, !isActive);
      } else {
        await setRestaurantActive(id, !isActive);
      }
    });
  }

  return (
    <>
      <button
        onClick={() => setConfirming(true)}
        disabled={pending}
        className={`rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-60 ${
          isActive
            ? "border-red-200 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950"
            : "border-green-200 text-green-700 hover:bg-green-50 dark:border-green-800 dark:text-green-300 dark:hover:bg-green-950"
        }`}
      >
        {pending ? "..." : isActive ? "Pausar" : "Reativar"}
      </button>

      <ConfirmDialog
        request={
          confirming
            ? {
                message: `Tem certeza que quer ${isActive ? "pausar" : "reativar"} "${name}"? ${
                  isActive
                    ? kind === "client"
                      ? "Todos os restaurantes deste cliente ficam bloqueados até reativar."
                      : "O painel do dono, o cardápio público e a cozinha/balcão deste restaurante ficam bloqueados até reativar."
                    : ""
                }`,
                confirmLabel: isActive ? "Pausar" : "Reativar",
                danger: isActive,
                onConfirm: confirmToggle,
              }
            : null
        }
        onClose={() => setConfirming(false)}
      />
    </>
  );
}
