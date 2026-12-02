"use client";

import { useTransition } from "react";
import { setRestaurantActive } from "@/lib/actions/super-admin";

export function ToggleActiveButton({
  restaurantId,
  isActive,
}: {
  restaurantId: string;
  isActive: boolean;
}) {
  const [pending, startTransition] = useTransition();

  function toggle() {
    const action = isActive ? "pausar" : "reativar";
    if (!confirm(`Tem certeza que quer ${action} este cliente?`)) return;
    startTransition(async () => {
      await setRestaurantActive(restaurantId, !isActive);
    });
  }

  return (
    <button
      onClick={toggle}
      disabled={pending}
      className={`rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-60 ${
        isActive
          ? "border-red-200 text-red-700 hover:bg-red-50"
          : "border-green-200 text-green-700 hover:bg-green-50"
      }`}
    >
      {pending ? "..." : isActive ? "Pausar" : "Reativar"}
    </button>
  );
}
