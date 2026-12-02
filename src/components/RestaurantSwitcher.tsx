"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useTransition } from "react";

// Dono com mais de um restaurante (mesmo Cliente) troca entre eles aqui,
// sem sair da página nem precisar de logout/login.
export function RestaurantSwitcher({
  currentRestaurantId,
  restaurants,
}: {
  currentRestaurantId: string;
  restaurants: { id: string; name: string }[];
}) {
  const { update } = useSession();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  if (restaurants.length <= 1) return null;

  function switchTo(restaurantId: string) {
    if (restaurantId === currentRestaurantId) return;
    startTransition(async () => {
      await update({ action: "switch_restaurant", restaurantId });
      router.refresh();
    });
  }

  return (
    <select
      value={currentRestaurantId}
      onChange={(e) => switchTo(e.target.value)}
      disabled={pending}
      className="rounded-lg border px-2 py-1 text-xs text-neutral-900 disabled:opacity-60"
    >
      {restaurants.map((r) => (
        <option key={r.id} value={r.id}>
          {r.name}
        </option>
      ))}
    </select>
  );
}
