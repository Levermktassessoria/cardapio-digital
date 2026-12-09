"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { MenuItem, Promotion, PromotionItem } from "@prisma/client";
import { deletePromotion, togglePromotion, updatePromotion } from "@/lib/actions/promotions";

type PromotionWithItems = Promotion & { items: (PromotionItem & { menuItem: MenuItem })[] };

export function PromotionRow({ promotion }: { promotion: PromotionWithItems }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [showItems, setShowItems] = useState(false);
  const [title, setTitle] = useState(promotion.title);
  const [description, setDescription] = useState(promotion.description ?? "");
  const [badgeColor, setBadgeColor] = useState(promotion.badgeColor ?? "#111111");

  async function toggle() {
    setPending(true);
    await togglePromotion(promotion.id, !promotion.isActive);
    setPending(false);
    router.refresh();
  }

  async function save() {
    setPending(true);
    await updatePromotion(promotion.id, { title, description, badgeColor });
    setPending(false);
    setEditing(false);
    router.refresh();
  }

  async function remove() {
    setConfirmingRemove(false);
    setPending(true);
    await deletePromotion(promotion.id);
    setPending(false);
    router.refresh();
  }

  if (editing) {
    return (
      <div className="space-y-2 rounded-xl border bg-white p-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Título"
          className="w-full rounded-lg border px-3 py-2 text-sm"
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descrição (opcional)"
          className="w-full rounded-lg border px-3 py-2 text-sm"
        />
        <label className="flex items-center gap-2 text-sm text-neutral-600">
          Cor do selo mostrado no cardápio
          <input
            type="color"
            value={badgeColor}
            onChange={(e) => setBadgeColor(e.target.value)}
            className="h-9 w-12 rounded-lg border"
          />
          <span
            className="rounded-full px-2 py-0.5 text-xs font-semibold text-white"
            style={{ backgroundColor: badgeColor }}
          >
            {title || "Promoção"}
          </span>
        </label>
        <div className="flex gap-2">
          <button
            onClick={() => setEditing(false)}
            className="rounded-lg border px-3 py-1.5 text-sm font-medium text-neutral-700"
          >
            Cancelar
          </button>
          <button
            onClick={save}
            disabled={pending}
            className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60"
          >
            {pending ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 font-medium">
            <span
              className="inline-block h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: promotion.badgeColor ?? "#111111" }}
            />
            {promotion.title}
          </p>
          {promotion.description && <p className="text-sm text-neutral-500">{promotion.description}</p>}
          <p className="mt-1 text-xs text-neutral-500">
            {promotion.discountType === "PERCENT"
              ? `${promotion.discountValue}% de desconto`
              : `€${(promotion.discountValue / 100).toFixed(2)} de desconto`}{" "}
            em {promotion.items.length} produto{promotion.items.length === 1 ? "" : "s"}{" "}
            <button type="button" onClick={() => setShowItems((v) => !v)} className="underline">
              {showItems ? "ocultar" : "ver produtos"}
            </button>
          </p>
          {showItems && (
            <p className="mt-1 text-xs text-neutral-400">{promotion.items.map((i) => i.menuItem.name).join(", ")}</p>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            onClick={() => setEditing(true)}
            className="rounded-lg border px-2 py-1 text-xs text-neutral-700"
          >
            Editar
          </button>
          <button
            onClick={toggle}
            disabled={pending}
            className={`rounded-lg border px-2 py-1 text-xs disabled:opacity-50 ${
              promotion.isActive ? "text-green-700" : "text-neutral-500"
            }`}
          >
            {promotion.isActive ? "Ativa" : "Inativa"}
          </button>
          <button
            onClick={() => setConfirmingRemove(true)}
            disabled={pending}
            className="rounded-lg border px-2 py-1 text-xs text-red-600 disabled:opacity-50"
          >
            Remover
          </button>
        </div>
      </div>

      {confirmingRemove && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setConfirmingRemove(false)}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm text-neutral-900">
              Remover a promoção <strong>{promotion.title}</strong>?
            </p>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setConfirmingRemove(false)}
                className="flex-1 rounded-lg border px-4 py-2 text-sm font-medium text-neutral-700"
              >
                Cancelar
              </button>
              <button
                onClick={remove}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white"
              >
                Remover
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
