"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { MenuItem, Promotion, PromotionItem } from "@prisma/client";
import { deletePromotion, togglePromotion, updatePromotion } from "@/lib/actions/promotions";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ConfirmDialog";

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
    setPending(true);
    await deletePromotion(promotion.id);
    setPending(false);
    router.refresh();
  }

  if (editing) {
    return (
      <Card className="space-y-2">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título" />
        <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descrição (opcional)" />
        <label className="flex items-center gap-2 text-sm text-text-muted">
          Cor do selo mostrado no cardápio
          <input
            type="color"
            value={badgeColor}
            onChange={(e) => setBadgeColor(e.target.value)}
            className="h-9 w-12 rounded-lg border border-border-input"
          />
          <span
            className="rounded-full px-2 py-0.5 text-xs font-semibold text-white"
            style={{ backgroundColor: badgeColor }}
          >
            {title || "Promoção"}
          </span>
        </label>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
            Cancelar
          </Button>
          <Button size="sm" onClick={save} loading={pending}>
            {pending ? "Guardando..." : "Guardar"}
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 font-medium text-text">
            <span
              className="inline-block h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: promotion.badgeColor ?? "#111111" }}
            />
            {promotion.title}
          </p>
          {promotion.description && <p className="text-sm text-text-muted">{promotion.description}</p>}
          <p className="mt-1 text-xs text-text-muted">
            {promotion.discountType === "PERCENT"
              ? `${promotion.discountValue}% de desconto`
              : `€${(promotion.discountValue / 100).toFixed(2)} de desconto`}{" "}
            em {promotion.items.length} produto{promotion.items.length === 1 ? "" : "s"}{" "}
            <button type="button" onClick={() => setShowItems((v) => !v)} className="underline">
              {showItems ? "ocultar" : "ver produtos"}
            </button>
          </p>
          {showItems && (
            <p className="mt-1 text-xs text-text-muted">{promotion.items.map((i) => i.menuItem.name).join(", ")}</p>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            onClick={() => setEditing(true)}
            className="rounded-lg border border-border px-2 py-1 text-xs text-text"
          >
            Editar
          </button>
          <button
            onClick={toggle}
            disabled={pending}
            className={`rounded-lg border border-border px-2 py-1 text-xs disabled:opacity-50 ${
              promotion.isActive ? "text-success" : "text-text-muted"
            }`}
          >
            {promotion.isActive ? "Ativa" : "Inativa"}
          </button>
          <button
            onClick={() => setConfirmingRemove(true)}
            disabled={pending}
            className="rounded-lg border border-border px-2 py-1 text-xs text-danger disabled:opacity-50"
          >
            Remover
          </button>
        </div>
      </div>

      <ConfirmDialog
        request={
          confirmingRemove
            ? {
                message: `Remover a promoção "${promotion.title}"?`,
                confirmLabel: "Remover",
                danger: true,
                onConfirm: remove,
              }
            : null
        }
        onClose={() => setConfirmingRemove(false)}
      />
    </Card>
  );
}
