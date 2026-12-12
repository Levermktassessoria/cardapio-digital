"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createFeaturedGroup,
  updateFeaturedGroup,
  deleteFeaturedGroup,
  moveFeaturedGroup,
} from "@/lib/actions/featured-groups";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export type FeaturedGroupData = {
  id: string;
  name: string;
  description: string | null;
  startTime: string | null;
  endTime: string | null;
};

function FeaturedGroupRow({
  group,
  isFirst,
  isLast,
}: {
  group: FeaturedGroupData;
  isFirst: boolean;
  isLast: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description ?? "");
  const [startTime, setStartTime] = useState(group.startTime ?? "");
  const [endTime, setEndTime] = useState(group.endTime ?? "");
  const [pending, startTransition] = useTransition();
  const [movePending, startMoveTransition] = useTransition();

  function save() {
    startTransition(async () => {
      await updateFeaturedGroup(group.id, { name, description, startTime, endTime });
      setEditing(false);
      router.refresh();
    });
  }

  function confirmDelete() {
    startTransition(async () => {
      await deleteFeaturedGroup(group.id);
      router.refresh();
    });
  }

  function move(direction: "up" | "down") {
    startMoveTransition(async () => {
      await moveFeaturedGroup(group.id, direction);
      router.refresh();
    });
  }

  if (editing) {
    return (
      <div className="space-y-2 rounded-lg border border-border bg-bg p-3">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do grupo" className="font-medium" />
        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descrição curta (opcional) — se deixar vazio, não aparece nada no cardápio"
          rows={2}
          className="resize-none text-xs"
        />
        <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
          <span>Só aparece das</span>
          <input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="rounded border border-border-input bg-surface px-2 py-1 text-text"
          />
          <span>às</span>
          <input
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="rounded border border-border-input bg-surface px-2 py-1 text-text"
          />
          {(startTime || endTime) && (
            <button
              onClick={() => {
                setStartTime("");
                setEndTime("");
              }}
              className="text-text-muted underline"
            >
              Limpar (deixar sempre ativo)
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setName(group.name);
              setDescription(group.description ?? "");
              setStartTime(group.startTime ?? "");
              setEndTime(group.endTime ?? "");
              setEditing(false);
            }}
            className="flex-1"
          >
            Cancelar
          </Button>
          <Button size="sm" onClick={save} disabled={!name.trim()} loading={pending} className="flex-1">
            {pending ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start justify-between gap-2 rounded-lg border border-border p-3">
      <div className="min-w-0">
        <p className="font-medium text-text">{group.name}</p>
        {group.description && <p className="text-xs text-text-muted">{group.description}</p>}
        <p className="mt-0.5 text-xs text-text-muted">
          {group.startTime && group.endTime ? `Só das ${group.startTime} às ${group.endTime}` : "Sempre ativo"}
        </p>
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

      <ConfirmDialog
        request={
          deleting
            ? {
                message: `Tem certeza que quer excluir o grupo "${group.name}"? Os pratos que estão nele não são apagados — eles só deixam de aparecer em destaque e continuam normais na categoria de cada um.`,
                confirmLabel: "Excluir",
                danger: true,
                onConfirm: confirmDelete,
              }
            : null
        }
        onClose={() => setDeleting(false)}
      />
    </div>
  );
}

export function FeaturedGroupsPanel({ groups }: { groups: FeaturedGroupData[] }) {
  const router = useRouter();
  const [newName, setNewName] = useState("");
  const [pending, setPending] = useState(false);

  async function addGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setPending(true);
    await createFeaturedGroup(newName.trim());
    setNewName("");
    setPending(false);
    router.refresh();
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
      <h2 className="font-medium text-text">Grupos de destaque</h2>
      <p className="text-xs text-text-muted">
        Cada grupo é uma vitrine no topo do cardápio do cliente. Sem horário, fica sempre visível (ex.:
        &quot;Sugestões da casa&quot;). Com horário, só aparece naquele intervalo — fora dele, some inteiro (o prato continua normal
        na categoria dele, sem o destaque). Quando dois grupos estão ativos ao mesmo tempo, a ordem das setas
        abaixo decide quem aparece primeiro. Pra colocar um prato num grupo, edite o prato e escolha o grupo.
      </p>

      {groups.length === 0 && <p className="text-sm text-text-muted">Nenhum grupo ainda.</p>}

      <div className="space-y-2">
        {groups.map((group, index) => (
          <FeaturedGroupRow
            key={group.id}
            group={group}
            isFirst={index === 0}
            isLast={index === groups.length - 1}
          />
        ))}
      </div>

      <form onSubmit={addGroup} className="flex gap-2">
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Novo grupo (ex: Destaques do almoço)"
          className="flex-1"
        />
        <Button type="submit" loading={pending}>
          Adicionar
        </Button>
      </form>
    </div>
  );
}
