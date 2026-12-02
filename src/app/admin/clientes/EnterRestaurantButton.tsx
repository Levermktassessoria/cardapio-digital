"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { enterRestaurant } from "@/lib/actions/super-admin";

export function EnterRestaurantButton({ restaurantId }: { restaurantId: string }) {
  const { update } = useSession();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function enter() {
    startTransition(async () => {
      const res = await enterRestaurant(restaurantId);
      if (!res.ok) return;
      await update({ action: "switch_restaurant", restaurantId: res.restaurantId });
      router.push("/admin");
    });
  }

  return (
    <button
      onClick={enter}
      disabled={pending}
      className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-60"
    >
      {pending ? "..." : "Acessar"}
    </button>
  );
}
