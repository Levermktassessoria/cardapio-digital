"use client";

import { useEffect, useState } from "react";
import { listMenusForItem, setItemMenu } from "@/lib/actions/menus";

type MenuRow = { id: string; name: string; kind: string; attached: boolean };

const KIND_LABEL: Record<string, string> = {
  SALAO: "Salão",
  TAKEAWAY: "Takeaway",
};

export function ItemMenusPanel({ menuItemId, onClose }: { menuItemId: string; onClose: () => void }) {
  const [menus, setMenus] = useState<MenuRow[] | null>(null);

  async function load() {
    const data = await listMenusForItem(menuItemId);
    setMenus(data);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuItemId]);

  async function toggle(menuId: string, attach: boolean) {
    setMenus((prev) => prev?.map((m) => (m.id === menuId ? { ...m, attached: attach } : m)) ?? null);
    await setItemMenu(menuItemId, menuId, attach);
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
          {menus === null && <p className="text-sm text-neutral-400">Carregando...</p>}
          <div className="space-y-2">
            {menus?.map((menu) => (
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
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
