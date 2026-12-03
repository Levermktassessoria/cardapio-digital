"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createFeaturedGroup,
  updateFeaturedGroup,
  deleteFeaturedGroup,
  moveFeaturedGroup,
} from "@/lib/actions/featured-groups";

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
    setDeleting(false);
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
      <div className="space-y-2 rounded-lg border bg-neutral-50 p-3">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nome do grupo"
          className="w-full rounded-lg border px-3 py-2 text-sm font-medium"
        />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descrição curta (opcional) — se deixar vazio, não aparece nada no cardápio"
          rows={2}
          className="w-full resize-none rounded-lg border px-3 py-2 text-xs"
        />
        <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
          <span>Só aparece das</span>
          <input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="rounded border px-2 py-1"
          />
          <span>às</span>
          <input
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="rounded border px-2 py-1"
          />
          {(startTime || endTime) && (
            <button
              onClick={() => {
                setStartTime("");
                setEndTime("");
              }}
              className="text-neutral-400 underline"
            >
              Limpar (deixar sempre ativo)
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              setName(group.name);
              setDescription(group.description ?? "");
              setStartTime(group.startTime ?? "");
              setEndTime(group.endTime ?? "");
              setEditing(false);
            }}
            className="flex-1 rounded-lg border px-3 py-1.5 text-xs font-medium text-neutral-700"
          >
            Cancelar
          </button>
          <button
            onClick={save}
            disabled={pending || !name.trim()}
            className="flex-1 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
          >
            {pending ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start justify-between gap-2 rounded-lg border p-3">
      <div className="min-w-0">
        <p className="font-medium text-neutral-900">{group.name}</p>
        {group.description && <p className="text-xs text-neutral-500">{group.description}</p>}
        <p className="mt-0.5 text-xs text-neutral-400">
          {group.startTime && group.endTime ? `Só das ${group.startTime} às ${group.endTime}` : "Sempre ativo"}
        </p>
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
              Tem certeza que quer excluir o grupo <strong>{group.name}</strong>?
            </p>
            <p className="mt-2 text-xs text-neutral-500">
              Os pratos que estão nele não são apagados — eles só deixam de aparecer em destaque e continuam
              normais na categoria de cada um.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setDeleting(false)}
                className="flex-1 rounded-lg border px-4 py-2 text-sm font-medium text-neutral-700"
              >
                Cancelar
              </button>
              <button
                onClick={confirmDelete}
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
    <div className="space-y-3 rounded-xl border bg-white p-4">
      <h2 className="font-medium">Grupos de destaque</h2>
      <p className="text-xs text-neutral-500">
        Cada grupo é uma vitrine no topo do cardápio do cliente. Sem horário, fica sempre visível (ex.: “Sugestões
        da casa”). Com horário, só aparece naquele intervalo — fora dele, some inteiro (o prato continua normal
        na categoria dele, sem o destaque). Quando dois grupos estão ativos ao mesmo tempo, a ordem das setas
        abaixo decide quem aparece primeiro. Pra colocar um prato num grupo, edite o prato e escolha o grupo.
      </p>

      {groups.length === 0 && <p className="text-sm text-neutral-400">Nenhum grupo ainda.</p>}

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
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Novo grupo (ex: Destaques do almoço)"
          className="flex-1 rounded-lg border px-3 py-2 text-sm"
        />
        <button
          disabled={pending}
          className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          Adicionar
        </button>
      </form>
    </div>
  );
}
