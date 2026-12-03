"use client";

import { useEffect, useState } from "react";
import { listMenuTagsForItem, createMenuTag, setItemTag, deleteMenuTag } from "@/lib/actions/menu-tags";

type TagRow = { id: string; name: string; description: string | null; attached: boolean };

export function MenuTagsPanel({ menuItemId, onClose }: { menuItemId: string; onClose: () => void }) {
  const [tags, setTags] = useState<TagRow[] | null>(null);
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [confirmingRemoveId, setConfirmingRemoveId] = useState<string | null>(null);

  async function load() {
    const data = await listMenuTagsForItem(menuItemId);
    setTags(data);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuItemId]);

  async function toggle(tagId: string, attach: boolean) {
    await setItemTag(menuItemId, tagId, attach);
    load();
  }

  async function createAndAttach(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const tagId = await createMenuTag(newName, newDescription);
      await setItemTag(menuItemId, tagId, true);
      setNewName("");
      setNewDescription("");
      load();
    } finally {
      setCreating(false);
    }
  }

  async function removeTag(tagId: string) {
    setConfirmingRemoveId(null);
    await deleteMenuTag(tagId);
    load();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl bg-white">
        <div className="flex items-center justify-between border-b p-4">
          <h2 className="text-lg font-semibold text-neutral-900">Tags do prato</h2>
          <button onClick={onClose} className="text-neutral-500">
            ✕
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          <p className="mb-3 text-xs text-neutral-500">
            Tags funcionam em qualquer prato, de qualquer categoria (ex.: &quot;Picante&quot;, &quot;Sugestão do
            chef&quot;) — a descrição aparece pro cliente no cardápio.
          </p>
          {tags === null && <p className="text-sm text-neutral-400">Carregando...</p>}
          <div className="space-y-2">
            {tags?.map((tag) => (
              <div key={tag.id} className="flex items-start gap-2 rounded-lg border p-2.5">
                <input
                  type="checkbox"
                  checked={tag.attached}
                  onChange={(e) => toggle(tag.id, e.target.checked)}
                  className="mt-1"
                />
                <div className="flex-1">
                  <p className="text-sm font-medium text-neutral-900">{tag.name}</p>
                  {tag.description && <p className="text-xs text-neutral-500">{tag.description}</p>}
                </div>
                <button onClick={() => setConfirmingRemoveId(tag.id)} className="shrink-0 text-xs text-red-600">
                  Excluir
                </button>
              </div>
            ))}
            {tags?.length === 0 && (
              <p className="text-sm text-neutral-400">Nenhuma tag ainda — crie a primeira abaixo.</p>
            )}
          </div>
        </div>
        <form onSubmit={createAndAttach} className="space-y-2 border-t p-4">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nome (ex: Picante, Sugestão do chef)"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
          <input
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Descrição curta (opcional)"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
          <button
            disabled={creating || !newName.trim()}
            className="w-full rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {creating ? "Criando..." : "+ Criar e atrelar a este prato"}
          </button>
        </form>
      </div>

      {confirmingRemoveId && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => {
            e.stopPropagation();
            setConfirmingRemoveId(null);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm text-neutral-900">
              Excluir a tag <strong>{tags?.find((t) => t.id === confirmingRemoveId)?.name}</strong>? Ela sai de todos
              os pratos que a usam.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setConfirmingRemoveId(null)}
                className="flex-1 rounded-lg border px-4 py-2 text-sm font-medium text-neutral-700"
              >
                Cancelar
              </button>
              <button
                onClick={() => removeTag(confirmingRemoveId)}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
