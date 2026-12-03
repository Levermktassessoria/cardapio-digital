"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateHighlightSection } from "@/lib/actions/menu";

export function HighlightSectionForm({
  highlightSectionTitle,
  highlightSectionDescription,
}: {
  highlightSectionTitle: string;
  highlightSectionDescription: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(highlightSectionTitle);
  const [description, setDescription] = useState(highlightSectionDescription);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);

  async function save() {
    setPending(true);
    setSaved(false);
    await updateHighlightSection(title, description);
    setPending(false);
    setSaved(true);
    router.refresh();
  }

  return (
    <div className="rounded-xl border bg-white p-4">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between text-left text-sm font-medium text-neutral-700"
      >
        <span>
          Seção “{highlightSectionTitle}” (pratos destacados ou em promoção) — editar título e descrição
        </span>
        <span className="text-neutral-400">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          <p className="text-xs text-neutral-500">
            Essa seção aparece sozinha no topo do cardápio do cliente assim que algum prato estiver marcado
            “Destacar” ou tiver uma promoção ativa. Dá pra mudar o texto aqui pra qualquer idioma.
          </p>
          <div>
            <label className="mb-1 block text-sm text-neutral-600">Título</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm text-neutral-600">Descrição (opcional)</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
          <button
            onClick={save}
            disabled={pending}
            className="rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {pending ? "Guardando..." : "Guardar"}
          </button>
          {saved && <span className="ml-2 text-sm text-green-700">Guardado!</span>}
        </div>
      )}
    </div>
  );
}
