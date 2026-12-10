"use client";

import { useEffect, useState } from "react";
import { listMenusForItem, setItemMenu, setRodizioItemLink } from "@/lib/actions/menus";

type MenuRow = {
  id: string;
  name: string;
  kind: string;
  attached: boolean;
  isIncludedInTier: boolean;
  priceOverrideCents: number | null;
};

const KIND_LABEL: Record<string, string> = {
  SALAO: "Salão",
  TAKEAWAY: "Takeaway",
};

function centsToEuros(cents: number | null) {
  return cents === null ? "" : (cents / 100).toFixed(2).replace(".", ",");
}

export function ItemMenusPanel({ menuItemId, onClose }: { menuItemId: string; onClose: () => void }) {
  const [menus, setMenus] = useState<MenuRow[] | null>(null);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [rodizioError, setRodizioError] = useState<string | null>(null);

  async function load() {
    const data = await listMenusForItem(menuItemId);
    setMenus(data.menus);
    setPriceDrafts(
      Object.fromEntries(data.menus.map((m) => [m.id, centsToEuros(m.priceOverrideCents)]))
    );
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuItemId]);

  async function toggle(menuId: string, attach: boolean) {
    setMenus((prev) => prev?.map((m) => (m.id === menuId ? { ...m, attached: attach } : m)) ?? null);
    await setItemMenu(menuItemId, menuId, attach);
  }

  async function updateRodizioLink(menu: MenuRow, patch: { isIncludedInTier?: boolean; priceOverrideEuros?: string }) {
    const isIncludedInTier = patch.isIncludedInTier ?? menu.isIncludedInTier;
    const priceOverrideEuros = patch.priceOverrideEuros ?? priceDrafts[menu.id] ?? "";
    setMenus((prev) => prev?.map((m) => (m.id === menu.id ? { ...m, isIncludedInTier, attached: true } : m)) ?? null);
    setPriceDrafts((prev) => ({ ...prev, [menu.id]: priceOverrideEuros }));
    setRodizioError(null);
    const result = await setRodizioItemLink(menuItemId, menu.id, { attach: true, isIncludedInTier, priceOverrideEuros });
    if (!result.ok) setRodizioError(result.error);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={(e) => e.stopPropagation()}>
      <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl bg-white">
        <div className="flex items-center justify-between border-b p-4">
          <h2 className="text-lg font-semibold text-neutral-900">Cardápios</h2>
          <button onClick={onClose} className="text-neutral-500">
            ✕
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          <p className="mb-3 text-xs text-neutral-500">
            Em quais cardápios esse prato aparece — pode estar em um, vários ou todos.
          </p>
          {rodizioError && <p className="mb-3 text-sm text-red-600">{rodizioError}</p>}
          {menus === null && <p className="text-sm text-neutral-400">Carregando...</p>}
          <div className="space-y-2">
            {menus?.map((menu) =>
              menu.kind === "RODIZIO" ? (
                <div key={menu.id} className="rounded-lg border p-2.5">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={menu.attached}
                      onChange={(e) => toggle(menu.id, e.target.checked)}
                    />
                    <span className="text-sm font-medium text-neutral-900">{menu.name}</span>
                  </label>
                  {menu.attached && (
                    <div className="mt-2 space-y-2 pl-6">
                      <label className="flex items-center gap-2 text-sm text-neutral-700">
                        <input
                          type="checkbox"
                          checked={menu.isIncludedInTier}
                          onChange={(e) => updateRodizioLink(menu, { isIncludedInTier: e.target.checked })}
                        />
                        Incluído no rodízio (grátis)
                      </label>
                      {!menu.isIncludedInTier && (
                        <div>
                          <label className="mb-1 block text-xs text-neutral-500">
                            Preço nesse cardápio (vazio = usa o preço normal do produto)
                          </label>
                          <input
                            value={priceDrafts[menu.id] ?? ""}
                            onChange={(e) => setPriceDrafts((prev) => ({ ...prev, [menu.id]: e.target.value }))}
                            onBlur={() => updateRodizioLink(menu, {})}
                            placeholder="ex: 3,00"
                            className="w-28 rounded-lg border px-2 py-1 text-sm"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <label key={menu.id} className="flex items-center gap-2 rounded-lg border p-2.5">
                  <input
                    type="checkbox"
                    checked={menu.attached}
                    onChange={(e) => toggle(menu.id, e.target.checked)}
                  />
                  <span className="text-sm font-medium text-neutral-900">
                    {KIND_LABEL[menu.kind] ?? menu.name}
                  </span>
                </label>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
