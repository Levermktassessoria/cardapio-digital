"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateCategory, deleteCategory, moveCategory } from "@/lib/actions/menu";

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
      <div className="mb-3 space-y-2 rounded-lg border bg-neutral-50 p-3">
        <input
          value={nameValue}
          onChange={(e) => setNameValue(e.target.value)}
          placeholder="Nome da categoria"
          className="w-full rounded-lg border px-3 py-2 text-sm font-medium"
        />
        <textarea
          value={descriptionValue}
          onChange={(e) => setDescriptionValue(e.target.value)}
          placeholder="Descrição curta (opcional) — se deixar vazio, não aparece nada no cardápio"
          rows={2}
          className="w-full resize-none rounded-lg border px-3 py-2 text-xs"
        />
        <div className="flex gap-2">
          <button
            onClick={() => {
              setNameValue(name);
              setDescriptionValue(description ?? "");
              setEditing(false);
            }}
            className="flex-1 rounded-lg border px-3 py-1.5 text-xs font-medium text-neutral-700"
          >
            Cancelar
          </button>
          <button
            onClick={save}
            disabled={pending || !nameValue.trim()}
            className="flex-1 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
          >
            {pending ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-1 flex items-start justify-between gap-2">
      <div className="min-w-0">
        <h2 className="font-medium">{name}</h2>
        {description && <p className="text-xs text-neutral-500">{description}</p>}
      </div>
      <div className="flex shrink-0 gap-1">
        <button
          onClick={() => move("up")}
          disabled={isFirst || movePending}
          title="Mover pra cima"
          className="rounded-lg border px-2 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-50 disabled:opacity-30"
        >
          ▲
        </button>
        <button
          onClick={() => move("down")}
          disabled={isLast || movePending}
          title="Mover pra baixo"
          className="rounded-lg border px-2 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-50 disabled:opacity-30"
        >
          ▼
        </button>
        <button
          onClick={() => setEditing(true)}
          className="rounded-lg border px-2 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-50"
        >
          Editar
        </button>
        <button
          onClick={() => setDeleting(true)}
          className="rounded-lg border border-red-200 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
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
            className="w-full max-w-sm rounded-2xl bg-white p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-sm text-neutral-900">
              Tem certeza que quer excluir a categoria <strong>{name}</strong>?
            </p>
            <p className="mt-2 text-xs text-neutral-500">
              {itemCount > 0
                ? `Essa categoria tem ${itemCount} prato${itemCount > 1 ? "s" : ""}. Excluir a categoria apaga ${itemCount > 1 ? "todos eles" : "ele"} junto — isso não pode ser desfeito.`
                : "Essa ação não pode ser desfeita."}
            </p>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setDeleting(false)}
                disabled={pending}
                className="flex-1 rounded-lg border px-4 py-2 text-sm font-medium text-neutral-700 disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                onClick={confirmDelete}
                disabled={pending}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                {pending ? "Excluindo…" : "Excluir"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
