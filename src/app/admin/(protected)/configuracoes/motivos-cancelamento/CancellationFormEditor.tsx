"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { CancellationReason } from "@prisma/client";
import {
  updateCancellationFormTitle,
  addCancellationReason,
  updateCancellationReason,
  deleteCancellationReason,
} from "@/lib/actions/cancellation-reasons";

function ReasonRow({
  reason,
  onSaved,
  onDeleted,
}: {
  reason: CancellationReason;
  onSaved: () => void;
  onDeleted: () => void;
}) {
  const [label, setLabel] = useState(reason.label);
  const [pending, setPending] = useState(false);
  const dirty = label.trim() !== reason.label && label.trim().length > 0;

  async function save() {
    if (!dirty) return;
    setPending(true);
    await updateCancellationReason(reason.id, label);
    setPending(false);
    onSaved();
  }

  async function remove() {
    setPending(true);
    await deleteCancellationReason(reason.id);
    setPending(false);
    onDeleted();
  }

  return (
    <div className="flex items-center gap-2">
      <input
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        className="w-full rounded-lg border px-3 py-2 text-sm"
      />
      {dirty && (
        <button
          onClick={save}
          disabled={pending}
          className="shrink-0 rounded-lg bg-neutral-900 px-3 py-2 text-xs font-medium text-white disabled:opacity-60"
        >
          Guardar
        </button>
      )}
      <button onClick={remove} disabled={pending} className="shrink-0 text-xs text-red-600 disabled:opacity-60">
        Excluir
      </button>
    </div>
  );
}

export function CancellationFormEditor({
  initialTitle,
  initialReasons,
}: {
  initialTitle: string | null;
  initialReasons: CancellationReason[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle ?? "Por que você quer cancelar?");
  const [titleSaved, setTitleSaved] = useState(false);
  const [titlePending, setTitlePending] = useState(false);
  const [newReason, setNewReason] = useState("");
  const [creating, setCreating] = useState(false);

  async function saveTitle() {
    setTitlePending(true);
    setTitleSaved(false);
    await updateCancellationFormTitle(title);
    setTitlePending(false);
    setTitleSaved(true);
  }

  async function addReason() {
    if (!newReason.trim()) return;
    setCreating(true);
    await addCancellationReason(newReason);
    setCreating(false);
    setNewReason("");
    router.refresh();
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-neutral-900">Formulário de cancelamento</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Pergunta e motivos que aparecem pro cliente (e pra cozinha/balcão) na hora de cancelar um pedido ou
          prato. Só é possível cancelar enquanto o pedido ainda não começou a ser preparado.
        </p>
      </div>

      <div className="space-y-2 rounded-xl border bg-white p-4">
        <label className="mb-1 block text-sm text-neutral-600">Pergunta principal</label>
        <div className="flex items-center gap-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex: Por que você quer cancelar?"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
          <button
            onClick={saveTitle}
            disabled={titlePending}
            className="shrink-0 rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {titlePending ? "Guardando..." : "Guardar"}
          </button>
        </div>
        {titleSaved && <p className="text-xs text-green-700">Guardado!</p>}
      </div>

      <div className="space-y-3 rounded-xl border bg-white p-4">
        <p className="text-sm font-medium text-neutral-700">Motivos (múltipla escolha)</p>
        {initialReasons.length === 0 && (
          <p className="text-sm text-neutral-400">Nenhum motivo ainda — adicione o primeiro abaixo.</p>
        )}
        <div className="space-y-2">
          {initialReasons.map((reason) => (
            <ReasonRow
              key={reason.id}
              reason={reason}
              onSaved={() => router.refresh()}
              onDeleted={() => router.refresh()}
            />
          ))}
        </div>
        <div className="flex items-center gap-2 border-t pt-3">
          <input
            value={newReason}
            onChange={(e) => setNewReason(e.target.value)}
            placeholder="Novo motivo (ex: Demorou muito)"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
          <button
            onClick={addReason}
            disabled={creating || !newReason.trim()}
            className="shrink-0 rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            + Adicionar
          </button>
        </div>
      </div>

      <p className="text-xs text-neutral-400">
        Além dos motivos de múltipla escolha, o cliente sempre tem uma caixinha opcional pra escrever o que
        quiser — isso não precisa ser configurado.
      </p>
    </div>
  );
}
