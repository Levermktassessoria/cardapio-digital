"use client";

import { useState } from "react";
import type { MenuItem, Promotion, PromotionItem } from "@prisma/client";
import { deletePromotion, togglePromotion } from "@/lib/actions/promotions";

type PromotionWithItems = Promotion & { items: (PromotionItem & { menuItem: MenuItem })[] };

export function PromotionRow({ promotion }: { promotion: PromotionWithItems }) {
  const [pending, setPending] = useState(false);

  async function toggle() {
    setPending(true);
    await togglePromotion(promotion.id, !promotion.isActive);
    setPending(false);
  }

  async function remove() {
    if (!confirm(`Remover a promoção "${promotion.title}"?`)) return;
    setPending(true);
    await deletePromotion(promotion.id);
    setPending(false);
  }

  return (
    <div className="rounded-xl border bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium">{promotion.title}</p>
          {promotion.description && <p className="text-sm text-neutral-500">{promotion.description}</p>}
          <p className="mt-1 text-xs text-neutral-500">
            {promotion.discountType === "PERCENT"
              ? `${promotion.discountValue}% de desconto`
              : `€${(promotion.discountValue / 100).toFixed(2)} de desconto`}{" "}
            em: {promotion.items.map((i) => i.menuItem.name).join(", ")}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            onClick={toggle}
            disabled={pending}
            className={`rounded-lg border px-2 py-1 text-xs disabled:opacity-50 ${
              promotion.isActive ? "text-green-700" : "text-neutral-500"
            }`}
          >
            {promotion.isActive ? "Ativa" : "Inativa"}
          </button>
          <button onClick={remove} disabled={pending} className="rounded-lg border px-2 py-1 text-xs text-red-600 disabled:opacity-50">
            Remover
          </button>
        </div>
      </div>
    </div>
  );
}
