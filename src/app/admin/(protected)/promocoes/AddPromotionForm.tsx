"use client";

import { useMemo, useState } from "react";
import { createPromotion } from "@/lib/actions/promotions";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { FilterPill } from "@/components/ui/FilterPill";

type MenuItemView = { id: string; name: string; menus: { menuId: string }[] };
type MenuView = { id: string; name: string; kind: string };

const KIND_LABEL: Record<string, string> = {
  SALAO: "Salão",
  TAKEAWAY: "Takeaway",
};

export function AddPromotionForm({
  menuItems,
  menus,
  defaultColor,
}: {
  menuItems: MenuItemView[];
  menus: MenuView[];
  defaultColor: string;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED_AMOUNT">("PERCENT");
  const [discountValue, setDiscountValue] = useState("");
  const [badgeColor, setBadgeColor] = useState(defaultColor);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState(false);

  const availableItems = useMemo(
    () => (menuId ? menuItems.filter((item) => item.menus.some((m) => m.menuId === menuId)) : []),
    [menuId, menuItems]
  );
  const allSelected = availableItems.length > 0 && availableItems.every((item) => selected.includes(item.id));

  function chooseMenu(id: string) {
    setMenuId(id);
    setSelected([]);
  }

  function toggleItem(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleAll() {
    setSelected(allSelected ? [] : availableItems.map((item) => item.id));
  }

  function reset() {
    setTitle("");
    setDescription("");
    setDiscountValue("");
    setMenuId(null);
    setSelected([]);
    setOpen(false);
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
      menuId,
    });
    setPending(false);
    reset();
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-full rounded-xl border border-dashed border-border bg-surface px-4 py-3 text-sm font-medium text-text-muted hover:bg-bg"
      >
        + Nova promoção
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-medium text-text">Nova promoção</h2>
        <button type="button" onClick={reset} className="text-sm text-text-muted">
          Cancelar
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Título (ex: Happy Hour)"
          className="min-w-[160px] flex-1"
        />
        <Input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descrição (opcional)"
          className="min-w-[160px] flex-1"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={discountType}
          onChange={(e) => setDiscountType(e.target.value as "PERCENT" | "FIXED_AMOUNT")}
          className="rounded-lg border border-border-input bg-surface px-3 py-2 text-sm text-text"
        >
          <option value="PERCENT">% de desconto</option>
          <option value="FIXED_AMOUNT">€ de desconto</option>
        </select>
        <Input
          value={discountValue}
          onChange={(e) => setDiscountValue(e.target.value)}
          placeholder={discountType === "PERCENT" ? "10" : "1,50"}
          className="w-28"
        />
        <label className="flex items-center gap-2 text-sm text-text-muted">
          Cor do selo
          <input
            type="color"
            value={badgeColor}
            onChange={(e) => setBadgeColor(e.target.value)}
            className="h-9 w-12 rounded-lg border border-border-input"
          />
        </label>
      </div>

      <div>
        <p className="mb-1.5 text-sm text-text-muted">Cardápio</p>
        <div className="flex flex-wrap gap-2">
          {menus.map((menu) => (
            <FilterPill key={menu.id} selected={menuId === menu.id} onClick={() => chooseMenu(menu.id)}>
              {KIND_LABEL[menu.kind] ?? menu.name}
            </FilterPill>
          ))}
        </div>
      </div>

      {menuId && (
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-sm text-text-muted">Produtos desse cardápio</p>
            {availableItems.length > 0 && (
              <label className="flex items-center gap-1.5 text-xs text-text-muted">
                <input type="checkbox" checked={allSelected} onChange={toggleAll} />
                Selecionar todos
              </label>
            )}
          </div>
          {availableItems.length === 0 ? (
            <p className="text-sm text-text-muted">Esse cardápio ainda não tem produtos.</p>
          ) : (
            <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
              {availableItems.map((item) => (
                <label
                  key={item.id}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-text hover:bg-bg"
                >
                  <input type="checkbox" checked={selected.includes(item.id)} onChange={() => toggleItem(item.id)} />
                  {item.name}
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      <Button type="submit" disabled={pending || selected.length === 0} loading={pending}>
        {pending ? "Criando..." : "Criar promoção"}
      </Button>
    </form>
  );
}
