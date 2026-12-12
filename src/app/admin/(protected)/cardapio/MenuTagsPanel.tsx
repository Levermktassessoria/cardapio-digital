"use client";

import { useEffect, useState } from "react";
import { listMenuTagsForItem, createMenuTag, setItemTag, deleteMenuTag } from "@/lib/actions/menu-tags";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ConfirmDialog";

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
    await deleteMenuTag(tagId);
    load();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl bg-surface">
        <div className="flex items-center justify-between border-b border-border p-4">
          <h2 className="text-lg font-semibold text-text">Tags do prato</h2>
          <button onClick={onClose} className="text-text-muted">
            ✕
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          <p className="mb-3 text-xs text-text-muted">
            Tags funcionam em qualquer prato, de qualquer categoria (ex.: &quot;Picante&quot;, &quot;Sugestão do
            chef&quot;) — a descrição aparece pro cliente no cardápio.
          </p>
          {tags === null && <p className="text-sm text-text-muted">Carregando...</p>}
          <div className="space-y-2">
            {tags?.map((tag) => (
              <div key={tag.id} className="flex items-start gap-2 rounded-lg border border-border p-2.5">
                <input
                  type="checkbox"
                  checked={tag.attached}
                  onChange={(e) => toggle(tag.id, e.target.checked)}
                  className="mt-1"
                />
                <div className="flex-1">
                  <p className="text-sm font-medium text-text">{tag.name}</p>
                  {tag.description && <p className="text-xs text-text-muted">{tag.description}</p>}
                </div>
                <button onClick={() => setConfirmingRemoveId(tag.id)} className="shrink-0 text-xs text-danger">
                  Excluir
                </button>
              </div>
            ))}
            {tags?.length === 0 && (
              <p className="text-sm text-text-muted">Nenhuma tag ainda — crie a primeira abaixo.</p>
            )}
          </div>
        </div>
        <form onSubmit={createAndAttach} className="space-y-2 border-t border-border p-4">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nome (ex: Picante, Sugestão do chef)"
          />
          <Input
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Descrição curta (opcional)"
          />
          <Button type="submit" disabled={!newName.trim()} loading={creating} className="w-full">
            {creating ? "Criando..." : "+ Criar e atrelar a este prato"}
          </Button>
        </form>
      </div>

      <ConfirmDialog
        request={
          confirmingRemoveId
            ? {
                message: `Excluir a tag "${tags?.find((t) => t.id === confirmingRemoveId)?.name}"? Ela sai de todos os pratos que a usam.`,
                confirmLabel: "Excluir",
                danger: true,
                onConfirm: () => removeTag(confirmingRemoveId),
              }
            : null
        }
        onClose={() => setConfirmingRemoveId(null)}
      />
    </div>
  );
}
