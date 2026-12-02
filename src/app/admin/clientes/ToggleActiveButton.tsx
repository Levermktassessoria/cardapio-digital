"use client";

import { useState, useTransition } from "react";
import { setClientActive, setRestaurantActive } from "@/lib/actions/super-admin";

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
    setConfirming(false);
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
            ? "border-red-200 text-red-700 hover:bg-red-50"
            : "border-green-200 text-green-700 hover:bg-green-50"
        }`}
      >
        {pending ? "..." : isActive ? "Pausar" : "Reativar"}
      </button>

      {confirming && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setConfirming(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-sm text-neutral-900">
              Tem certeza que quer {isActive ? "pausar" : "reativar"} <strong>{name}</strong>?
            </p>
            {isActive && (
              <p className="mt-2 text-xs text-neutral-500">
                {kind === "client"
                  ? "Todos os restaurantes deste cliente ficam bloqueados até reativar."
                  : "O painel do dono, o cardápio público e a cozinha/balcão deste restaurante ficam bloqueados até reativar."}
              </p>
            )}
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setConfirming(false)}
                className="flex-1 rounded-lg border px-4 py-2 text-sm font-medium text-neutral-700"
              >
                Cancelar
              </button>
              <button
                onClick={confirmToggle}
                className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium text-white ${
                  isActive ? "bg-red-600" : "bg-green-600"
                }`}
              >
                {isActive ? "Pausar" : "Reativar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
