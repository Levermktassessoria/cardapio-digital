"use client";

import { useState } from "react";
import type { MenuItem } from "@prisma/client";
import { createPromotion } from "@/lib/actions/promotions";

export function AddPromotionForm({ menuItems, defaultColor }: { menuItems: MenuItem[]; defaultColor: string }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED_AMOUNT">("PERCENT");
  const [discountValue, setDiscountValue] = useState("");
  const [badgeColor, setBadgeColor] = useState(defaultColor);
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState(false);

  function toggleItem(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !discountValue.trim() || selected.length === 0) return;
    setPending(true);
    await createPromotion({
      title: title.trim(),
      description,
      discountType,
      discountValue,
      badgeColor,
      menuItemIds: selected,
    });
    setTitle("");
    setDescription("");
    setDiscountValue("");
    setSelected([]);
    setPending(false);
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border bg-white p-4">
      <h2 className="font-medium">Nova promoção</h2>
      <div className="flex flex-wrap gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Título (ex: Happy Hour)"
          className="min-w-[160px] flex-1 rounded-lg border px-3 py-2 text-sm"
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descrição (opcional)"
          className="min-w-[160px] flex-1 rounded-lg border px-3 py-2 text-sm"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={discountType}
          onChange={(e) => setDiscountType(e.target.value as "PERCENT" | "FIXED_AMOUNT")}
          className="rounded-lg border px-3 py-2 text-sm"
        >
          <option value="PERCENT">% de desconto</option>
          <option value="FIXED_AMOUNT">€ de desconto</option>
        </select>
        <input
          value={discountValue}
          onChange={(e) => setDiscountValue(e.target.value)}
          placeholder={discountType === "PERCENT" ? "10" : "1,50"}
          className="w-28 rounded-lg border px-3 py-2 text-sm"
        />
        <label className="flex items-center gap-2 text-sm text-neutral-600">
          Cor do selo
          <input
            type="color"
            value={badgeColor}
            onChange={(e) => setBadgeColor(e.target.value)}
            className="h-9 w-12 rounded-lg border"
          />
        </label>
      </div>
      <div>
        <p className="mb-1 text-sm text-neutral-600">Aplicar a:</p>
        <div className="flex flex-wrap gap-2">
          {menuItems.map((item) => (
            <label
              key={item.id}
              className={`cursor-pointer rounded-full border px-3 py-1 text-xs ${
                selected.includes(item.id) ? "border-neutral-900 bg-neutral-900 text-white" : "text-neutral-600"
              }`}
            >
              <input
                type="checkbox"
                className="hidden"
                checked={selected.includes(item.id)}
                onChange={() => toggleItem(item.id)}
              />
              {item.name}
            </label>
          ))}
        </div>
      </div>
      <button
        disabled={pending}
        className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        Criar promoção
      </button>
    </form>
  );
}
