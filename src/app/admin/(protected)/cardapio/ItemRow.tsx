"use client";

import { useState } from "react";
import type { MenuItem } from "@prisma/client";
import { formatCents } from "@/lib/money";
import { deleteMenuItem, toggleItemAvailability } from "@/lib/actions/menu";

export function ItemRow({ item }: { item: MenuItem }) {
  const [pending, setPending] = useState(false);

  async function toggle() {
    setPending(true);
    await toggleItemAvailability(item.id, !item.isAvailable);
    setPending(false);
  }

  async function remove() {
    if (!confirm(`Remover "${item.name}" do cardápio?`)) return;
    setPending(true);
    await deleteMenuItem(item.id);
    setPending(false);
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-medium ${!item.isAvailable ? "text-neutral-400" : ""}`}>
          {item.name}
        </p>
        <p className="text-xs text-neutral-500">{formatCents(item.priceCents)}</p>
      </div>
      <button
        onClick={toggle}
        disabled={pending}
        className="rounded-lg border px-2 py-1 text-xs text-neutral-600 disabled:opacity-50"
      >
        {item.isAvailable ? "Disponível" : "Esgotado"}
      </button>
      <button
        onClick={remove}
        disabled={pending}
        className="rounded-lg border px-2 py-1 text-xs text-red-600 disabled:opacity-50"
      >
        Remover
      </button>
    </div>
  );
}
