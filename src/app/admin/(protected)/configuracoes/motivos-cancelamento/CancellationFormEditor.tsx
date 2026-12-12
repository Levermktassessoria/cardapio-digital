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
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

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
      <Input value={label} onChange={(e) => setLabel(e.target.value)} />
      {dirty && (
        <Button size="sm" onClick={save} loading={pending}>
          Guardar
        </Button>
      )}
      <button onClick={remove} disabled={pending} className="shrink-0 text-xs text-danger disabled:opacity-60">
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
        <h1 className="text-lg font-semibold text-text">Formulário de cancelamento</h1>
        <p className="mt-1 text-sm text-text-muted">
          Pergunta e motivos que aparecem pro cliente (e pra cozinha/balcão) na hora de cancelar um pedido ou
          prato. Só é possível cancelar enquanto o pedido ainda não começou a ser preparado.
        </p>
      </div>

      <div className="space-y-2 rounded-xl border border-border bg-surface p-4">
        <label className="mb-1 block text-sm text-text-muted">Pergunta principal</label>
        <div className="flex items-center gap-2">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex: Por que você quer cancelar?" />
          <Button onClick={saveTitle} loading={titlePending} className="shrink-0">
            {titlePending ? "Guardando..." : "Guardar"}
          </Button>
        </div>
        {titleSaved && <p className="text-xs text-success">Guardado!</p>}
      </div>

      <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
        <p className="text-sm font-medium text-text">Motivos (múltipla escolha)</p>
        {initialReasons.length === 0 && (
          <p className="text-sm text-text-muted">Nenhum motivo ainda — adicione o primeiro abaixo.</p>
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
        <div className="flex items-center gap-2 border-t border-border pt-3">
          <Input value={newReason} onChange={(e) => setNewReason(e.target.value)} placeholder="Novo motivo (ex: Demorou muito)" />
          <Button onClick={addReason} disabled={!newReason.trim()} loading={creating} className="shrink-0">
            + Adicionar
          </Button>
        </div>
      </div>

      <p className="text-xs text-text-muted">
        Além dos motivos de múltipla escolha, o cliente sempre tem uma caixinha opcional pra escrever o que
        quiser — isso não precisa ser configurado.
      </p>
    </div>
  );
}
