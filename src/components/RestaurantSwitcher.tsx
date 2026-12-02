"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useTransition } from "react";

export function RestaurantSwitcher({
  currentRestaurantId,
  restaurants,
  isImpersonating,
}: {
  currentRestaurantId: string;
  restaurants: { id: string; name: string }[];
  isImpersonating: boolean;
}) {
  const { update } = useSession();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function switchTo(restaurantId: string) {
    if (restaurantId === currentRestaurantId) return;
    startTransition(async () => {
      await update({ action: "switch_restaurant", restaurantId });
      router.push("/admin");
      router.refresh();
    });
  }

  function exitImpersonation() {
    startTransition(async () => {
      await update({ action: "switch_restaurant", restaurantId: null });
      router.push("/admin/clientes");
      router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-2">
      {restaurants.length > 1 && (
        <select
          value={currentRestaurantId}
          onChange={(e) => switchTo(e.target.value)}
          disabled={pending}
          className="rounded-lg border px-2 py-1.5 text-sm text-neutral-900 disabled:opacity-60"
        >
          {restaurants.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      )}
      {isImpersonating && (
        <button
          onClick={exitImpersonation}
          disabled={pending}
          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-800 disabled:opacity-60"
        >
          ← Voltar pra super admin
        </button>
      )}
    </div>
  );
}
