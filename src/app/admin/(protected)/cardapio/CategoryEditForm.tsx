"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateCategory, deleteCategory, moveCategory } from "@/lib/actions/menu";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";

export function CategoryEditForm({
  categoryId,
  name,
  description,
  itemCount,
  isFirst,
  isLast,
}: {
  categoryId: string;
  name: string;
  description: string | null;
  itemCount: number;
  isFirst: boolean;
  isLast: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [movePending, startMoveTransition] = useTransition();

  function move(direction: "up" | "down") {
    startMoveTransition(async () => {
      await moveCategory(categoryId, direction);
      router.refresh();
    });
  }
  const [nameValue, setNameValue] = useState(name);
  const [descriptionValue, setDescriptionValue] = useState(description ?? "");
  const [pending, startTransition] = useTransition();

  function save() {
    startTransition(async () => {
      await updateCategory(categoryId, nameValue, descriptionValue);
      setEditing(false);
      router.refresh();
    });
  }

  function confirmDelete() {
    // Mantém o diálogo aberto (com o botão mostrando "Excluindo...") até a
    // ação terminar, em vez de fechar na hora — excluir uma categoria com
    // muitos pratos junto pode demorar (apaga tudo em cascata), e sem esse
    // feedback a tela ficava parada sem nenhum sinal de que algo estava
    // acontecendo.
    startTransition(async () => {
      await deleteCategory(categoryId);
      setDeleting(false);
      router.refresh();
    });
  }

  if (editing) {
    return (
      <div className="mb-3 space-y-2 rounded-lg border border-border bg-bg p-3">
        <Input
          value={nameValue}
          onChange={(e) => setNameValue(e.target.value)}
          placeholder="Nome da categoria"
          className="font-medium"
        />
        <Textarea
          value={descriptionValue}
          onChange={(e) => setDescriptionValue(e.target.value)}
          placeholder="Descrição curta (opcional) — se deixar vazio, não aparece nada no cardápio"
          rows={2}
          className="resize-none text-xs"
        />
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setNameValue(name);
              setDescriptionValue(description ?? "");
              setEditing(false);
            }}
            className="flex-1"
          >
            Cancelar
          </Button>
          <Button size="sm" onClick={save} disabled={!nameValue.trim()} loading={pending} className="flex-1">
            {pending ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-1 flex items-start justify-between gap-2">
      <div className="min-w-0">
        <h2 className="font-medium text-text">{name}</h2>
        {description && <p className="text-xs text-text-muted">{description}</p>}
      </div>
      <div className="flex shrink-0 gap-1">
        <button
          onClick={() => move("up")}
          disabled={isFirst || movePending}
          title="Mover pra cima"
          className="rounded-lg border border-border px-2 py-1 text-xs font-medium text-text hover:bg-bg disabled:opacity-30"
        >
          ▲
        </button>
        <button
          onClick={() => move("down")}
          disabled={isLast || movePending}
          title="Mover pra baixo"
          className="rounded-lg border border-border px-2 py-1 text-xs font-medium text-text hover:bg-bg disabled:opacity-30"
        >
          ▼
        </button>
        <button
          onClick={() => setEditing(true)}
          className="rounded-lg border border-border px-2 py-1 text-xs font-medium text-text hover:bg-bg"
        >
          Editar
        </button>
        <button
          onClick={() => setDeleting(true)}
          className="rounded-lg border border-danger/40 px-2 py-1 text-xs font-medium text-danger hover:bg-danger/10"
        >
          Excluir
        </button>
      </div>

      {deleting && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setDeleting(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-surface p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-sm text-text">
              Tem certeza que quer excluir a categoria <strong>{name}</strong>?
            </p>
            <p className="mt-2 text-xs text-text-muted">
              {itemCount > 0
                ? `Essa categoria tem ${itemCount} prato${itemCount > 1 ? "s" : ""}. Excluir a categoria apaga ${itemCount > 1 ? "todos eles" : "ele"} junto — isso não pode ser desfeito.`
                : "Essa ação não pode ser desfeita."}
            </p>
            <div className="mt-5 flex gap-2">
              <Button variant="ghost" onClick={() => setDeleting(false)} disabled={pending} className="flex-1">
                Cancelar
              </Button>
              <Button variant="danger" onClick={confirmDelete} loading={pending} className="flex-1">
                {pending ? "Excluindo…" : "Excluir"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
