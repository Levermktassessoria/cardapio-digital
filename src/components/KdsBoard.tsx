"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatCents } from "@/lib/money";
import { isItemLate } from "@/lib/order-analytics";
import { ItemTimer } from "@/components/ItemTimer";

type ItemView = {
  id: string;
  nameSnapshot: string;
  quantity: number;
  notes: string | null;
  priceCentsSnapshot: number;
  prepTimeMinutesSnapshot: number;
  environmentIdSnapshot: string | null;
  status: string;
  startedAt: string | null;
  readyAt: string | null;
  modifiers: { nameSnapshot: string }[];
};

type OrderView = {
  id: string;
  status: string;
  notes: string | null;
  totalCents: number;
  createdAt: string;
  table: { label: string };
  items: ItemView[];
};

function toItemTiming(item: ItemView) {
  return {
    status: item.status,
    startedAt: item.startedAt ? new Date(item.startedAt) : null,
    readyAt: item.readyAt ? new Date(item.readyAt) : null,
    prepTimeMinutesSnapshot: item.prepTimeMinutesSnapshot,
  };
}

const COLUMNS: { status: string; title: string }[] = [
  { status: "RECEIVED", title: "Recebidos" },
  { status: "PREPARING", title: "Em preparação" },
  { status: "READY", title: "Prontos" },
];

type Tile = {
  key: string;
  orderId: string;
  tableLabel: string;
  createdAt: string;
  status: string;
  items: ItemView[];
};

function buildTiles(orders: OrderView[], environmentId: string): Tile[] {
  const tiles: Tile[] = [];
  for (const order of orders) {
    const relevantItems = order.items.filter(
      (i) => i.environmentIdSnapshot === environmentId && i.status !== "DELIVERED"
    );
    if (relevantItems.length === 0) continue;

    const byStatus = new Map<string, ItemView[]>();
    for (const item of relevantItems) {
      const list = byStatus.get(item.status) ?? [];
      list.push(item);
      byStatus.set(item.status, list);
    }
    for (const [status, items] of Array.from(byStatus)) {
      tiles.push({
        key: `${order.id}-${status}`,
        orderId: order.id,
        tableLabel: order.table.label,
        createdAt: order.createdAt,
        status,
        items,
      });
    }
  }
  return tiles;
}

async function patchItem(itemId: string, status: "PREPARING" | "READY" | "DELIVERED") {
  await fetch(`/api/order-items/${itemId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
}

type CancellationReasonView = { id: string; label: string };

// Cancelamento pela cozinha/balcão — só enquanto o pedido ainda está
// "RECEIVED" (coluna "Recebidos"; nenhum prato começou a ser preparado).
// Toque duplo (não tem login pra diferenciar quem está tocando) num prato
// cancela só aquele prato; toque duplo no card inteiro cancela o pedido
// todo da mesa. O mesmo formulário de motivos do cliente, configurado pelo
// dono em Configurações → Formulário de cancelamento.
type KdsCancelFlow = {
  scope: "ORDER" | "ITEM";
  orderId: string;
  itemId?: string;
  itemLabel?: string;
  step: "reason" | "confirm";
  selectedReasonIds: string[];
  note: string;
};

export function KdsBoard({
  restaurantId,
  environmentId,
  brandColor,
  title,
  otherEnvironments,
}: {
  restaurantId: string;
  environmentId: string;
  brandColor: string;
  title: string;
  otherEnvironments?: { href: string; label: string }[];
}) {
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [suspended, setSuspended] = useState(false);
  const [cancelFlow, setCancelFlow] = useState<KdsCancelFlow | null>(null);
  const [cancelReasons, setCancelReasons] = useState<CancellationReasonView[]>([]);
  const [cancelFormTitle, setCancelFormTitle] = useState("Por que quer cancelar?");
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const tapTimers = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const timers = tapTimers.current;
    return () => timers.forEach((timeout) => window.clearTimeout(timeout));
  }, []);

  useEffect(() => {
    fetch(`/api/cancellation-reasons?restaurantId=${restaurantId}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setCancelFormTitle(data.title);
        setCancelReasons(data.reasons);
      })
      .catch(() => null);
  }, [restaurantId]);

  // Toque único avança o status normalmente; um segundo toque no mesmo
  // alvo dentro de 350ms cancela em vez de avançar — só dá pra diferenciar
  // assim numa tela sem mouse (onDoubleClick não existe de verdade no touch).
  function handleTap(key: string, onSingleTap: () => void, onDoubleTap: () => void) {
    const existing = tapTimers.current.get(key);
    if (existing) {
      window.clearTimeout(existing);
      tapTimers.current.delete(key);
      onDoubleTap();
      return;
    }
    const timeout = window.setTimeout(() => {
      tapTimers.current.delete(key);
      onSingleTap();
    }, 350);
    tapTimers.current.set(key, timeout);
  }

  function openItemCancelFlow(orderId: string, item: ItemView) {
    setCancelError(null);
    setCancelFlow({
      scope: "ITEM",
      orderId,
      itemId: item.id,
      itemLabel: `${item.quantity}x ${item.nameSnapshot}`,
      step: "reason",
      selectedReasonIds: [],
      note: "",
    });
  }

  function openOrderCancelFlow(orderId: string) {
    setCancelError(null);
    setCancelFlow({ scope: "ORDER", orderId, step: "reason", selectedReasonIds: [], note: "" });
  }

  function toggleCancelReason(reasonId: string) {
    setCancelFlow((prev) =>
      prev
        ? {
            ...prev,
            selectedReasonIds: prev.selectedReasonIds.includes(reasonId)
              ? prev.selectedReasonIds.filter((id) => id !== reasonId)
              : [...prev.selectedReasonIds, reasonId],
          }
        : prev
    );
  }

  async function confirmKdsCancel() {
    if (!cancelFlow) return;
    setCancelSubmitting(true);
    setCancelError(null);
    const reasonLabels = cancelReasons
      .filter((r) => cancelFlow.selectedReasonIds.includes(r.id))
      .map((r) => r.label);
    try {
      const res =
        cancelFlow.scope === "ORDER"
          ? await fetch(`/api/orders/${cancelFlow.orderId}/cancel`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ reasonLabels, note: cancelFlow.note, cancelledBy: "RESTAURANT" }),
            })
          : await fetch(`/api/orders/${cancelFlow.orderId}/cancel-items`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                itemIds: [cancelFlow.itemId],
                reasonLabels,
                note: cancelFlow.note,
                cancelledBy: "RESTAURANT",
              }),
            });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setCancelError(data?.error ?? "Não foi possível cancelar. Tente novamente.");
        return;
      }
      setCancelFlow(null);
      await load();
    } finally {
      setCancelSubmitting(false);
    }
  }

  const load = useCallback(async () => {
    const res = await fetch(`/api/orders?restaurantId=${restaurantId}&activeOnly=true`, {
      cache: "no-store",
    });
    if (res.status === 403) {
      setSuspended(true);
      return;
    }
    if (!res.ok) return;
    const data = await res.json();
    setOrders(data.orders);
  }, [restaurantId]);

  useEffect(() => {
    load();
    const interval = setInterval(load, 4000);
    return () => clearInterval(interval);
  }, [load]);

  async function advanceItem(item: ItemView) {
    const noPrep = item.prepTimeMinutesSnapshot <= 0;
    if (item.status === "RECEIVED") {
      await patchItem(item.id, noPrep ? "READY" : "PREPARING");
    } else if (item.status === "PREPARING") {
      await patchItem(item.id, "READY");
    } else if (item.status === "READY") {
      await patchItem(item.id, "DELIVERED");
    }
    load();
  }

  async function deliverTile(tile: Tile) {
    await Promise.all(tile.items.map((item) => patchItem(item.id, "DELIVERED")));
    load();
  }

  const tiles = buildTiles(orders, environmentId);

  if (suspended) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-2 p-8 text-center">
        <h1 className="text-lg font-semibold text-neutral-900">Acesso pausado</h1>
        <p className="max-w-sm text-sm text-neutral-600">
          O acesso deste restaurante está temporariamente pausado.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-100 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold" style={{ color: brandColor }}>
          {title}
        </h1>
        {otherEnvironments && otherEnvironments.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {otherEnvironments.map((env) => (
              <a
                key={env.href}
                href={env.href}
                className="text-base font-medium underline"
                style={{ color: brandColor }}
              >
                Ir pra {env.label} →
              </a>
            ))}
          </div>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {COLUMNS.map((column) => {
          const columnTiles = tiles.filter((t) => t.status === column.status);
          return (
            <div key={column.status} className="rounded-xl bg-white p-3">
              <h2 className="mb-3 text-xl font-semibold text-neutral-700">{column.title}</h2>
              <div className="space-y-3">
                {columnTiles.map((tile) => {
                  const isReady = tile.status === "READY";
                  return (
                    <div
                      key={tile.key}
                      onClick={
                        isReady
                          ? () => deliverTile(tile)
                          : tile.status === "RECEIVED"
                            ? () => handleTap(`tile-${tile.key}`, () => {}, () => openOrderCancelFlow(tile.orderId))
                            : undefined
                      }
                      className={`rounded-lg border-2 p-3 ${
                        isReady ? "cursor-pointer border-green-300 hover:border-green-400" : "border-neutral-200"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xl font-bold">{tile.tableLabel}</span>
                        <span className="text-base text-neutral-400">
                          {new Date(tile.createdAt).toLocaleTimeString("pt-PT", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <ul className="mt-2 space-y-2">
                        {tile.items.map((item) => {
                          const late = isItemLate(toItemTiming(item));
                          const noPrep = item.prepTimeMinutesSnapshot <= 0;
                          const hint =
                            item.status === "RECEIVED"
                              ? `${noPrep ? "Toque quando pronto" : "Toque pra iniciar"} · 2 toques pra cancelar`
                              : item.status === "PREPARING"
                                ? "Toque quando pronto"
                                : "Toque pra entregar";
                          return (
                            <li
                              key={item.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (item.status !== "RECEIVED") {
                                  advanceItem(item);
                                  return;
                                }
                                // RECEIVED precisa do toque duplo pra diferenciar
                                // "iniciar preparo" (1 toque) de "cancelar" (2 toques)
                                handleTap(
                                  `item-${item.id}`,
                                  () => advanceItem(item),
                                  () => openItemCancelFlow(tile.orderId, item)
                                );
                              }}
                              className={`flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-md border p-2.5 ${
                                item.status === "READY"
                                  ? "border-green-300 bg-green-50 hover:bg-green-100"
                                  : late
                                    ? "border-red-300 bg-red-50 hover:bg-red-100"
                                    : "border-neutral-100 hover:bg-neutral-50"
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-lg font-medium leading-snug">
                                  <strong>{item.quantity}x</strong> {item.nameSnapshot}
                                </p>
                                {item.modifiers.length > 0 && (
                                  <p className="text-base text-neutral-500">
                                    + {item.modifiers.map((m) => m.nameSnapshot).join(", ")}
                                  </p>
                                )}
                                {item.notes && <p className="text-base text-neutral-500">— {item.notes}</p>}
                                <p className="text-xs text-neutral-400">{hint}</p>
                              </div>
                              <div className="flex shrink-0 flex-wrap items-center gap-2">
                                {item.startedAt && (
                                  <ItemTimer
                                    startedAt={new Date(item.startedAt)}
                                    readyAt={item.readyAt ? new Date(item.readyAt) : null}
                                    prepTimeMinutes={item.prepTimeMinutesSnapshot}
                                  />
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                      <p className="mt-2 text-right text-lg font-bold">
                        {formatCents(tile.items.reduce((sum, i) => sum + i.priceCentsSnapshot * i.quantity, 0))}
                      </p>
                      {isReady && (
                        <p className="mt-1 text-center text-xs text-neutral-400">Toque no card pra entregar tudo</p>
                      )}
                      {tile.status === "RECEIVED" && (
                        <p className="mt-1 text-center text-xs text-neutral-400">
                          2 toques no card pra cancelar o pedido todo
                        </p>
                      )}
                    </div>
                  );
                })}
                {columnTiles.length === 0 && <p className="text-base text-neutral-400">Nada aqui.</p>}
              </div>
            </div>
          );
        })}
      </div>

      {cancelFlow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setCancelFlow(null)}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
            {cancelFlow.step === "reason" && (
              <>
                <p className="mb-1 text-center text-sm text-neutral-500">
                  {cancelFlow.scope === "ORDER" ? "Cancelar pedido inteiro" : `Cancelar: ${cancelFlow.itemLabel}`}
                </p>
                <p className="mb-3 text-center font-semibold text-neutral-900">{cancelFormTitle}</p>
                <div className="space-y-2">
                  {cancelReasons.map((r) => (
                    <label key={r.id} className="flex items-center gap-2 text-sm text-neutral-700">
                      <input
                        type="checkbox"
                        checked={cancelFlow.selectedReasonIds.includes(r.id)}
                        onChange={() => toggleCancelReason(r.id)}
                      />
                      {r.label}
                    </label>
                  ))}
                </div>
                <textarea
                  value={cancelFlow.note}
                  onChange={(e) => setCancelFlow((prev) => (prev ? { ...prev, note: e.target.value } : prev))}
                  placeholder="Outro motivo (opcional)"
                  rows={2}
                  className="mt-3 w-full rounded-lg border px-3 py-2 text-sm"
                />
                <button
                  onClick={() => setCancelFlow((prev) => (prev ? { ...prev, step: "confirm" } : prev))}
                  className="mt-4 w-full rounded-lg bg-neutral-900 py-2.5 text-sm font-semibold text-white"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => setCancelFlow(null)}
                  className="mt-2 w-full rounded-lg border py-2.5 text-sm font-medium text-neutral-700"
                >
                  Voltar
                </button>
              </>
            )}

            {cancelFlow.step === "confirm" && (
              <>
                <p className="mb-2 text-center font-semibold text-neutral-900">Tem certeza que quer cancelar?</p>
                <p className="mb-4 text-center text-sm text-neutral-600">Essa ação não pode ser desfeita.</p>
                {cancelError && <p className="mb-3 text-center text-sm text-red-600">{cancelError}</p>}
                <div className="flex gap-2">
                  <button
                    onClick={() => setCancelFlow(null)}
                    className="flex-1 rounded-lg border py-2.5 text-sm font-medium text-neutral-700"
                  >
                    Não
                  </button>
                  <button
                    onClick={confirmKdsCancel}
                    disabled={cancelSubmitting}
                    className="flex-1 rounded-lg bg-red-600 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {cancelSubmitting ? "Cancelando..." : "Sim, cancelar"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
