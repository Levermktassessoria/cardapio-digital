"use client";

import { useCallback, useEffect, useState } from "react";
import { formatCents } from "@/lib/money";
import { isItemLate } from "@/lib/order-analytics";

type ItemView = {
  id: string;
  nameSnapshot: string;
  quantity: number;
  notes: string | null;
  priceCentsSnapshot: number;
  prepTimeMinutesSnapshot: number;
  destinationSnapshot: string;
  status: string;
  startedAt: string | null;
  readyAt: string | null;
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
  allOrderItemsReady: boolean;
};

function buildTiles(orders: OrderView[], destination: "KITCHEN" | "COUNTER"): Tile[] {
  const tiles: Tile[] = [];
  for (const order of orders) {
    const relevantItems = order.items.filter((i) => i.destinationSnapshot === destination);
    if (relevantItems.length === 0) continue;

    const byStatus = new Map<string, ItemView[]>();
    for (const item of relevantItems) {
      const list = byStatus.get(item.status) ?? [];
      list.push(item);
      byStatus.set(item.status, list);
    }
    const allOrderItemsReady = order.items.every((i) => i.status === "READY");
    for (const [status, items] of Array.from(byStatus)) {
      tiles.push({
        key: `${order.id}-${status}`,
        orderId: order.id,
        tableLabel: order.table.label,
        createdAt: order.createdAt,
        status,
        items,
        allOrderItemsReady,
      });
    }
  }
  return tiles;
}

export function KdsBoard({
  restaurantId,
  destination,
  brandColor,
  title,
  otherScreenUrl,
  otherScreenLabel,
}: {
  restaurantId: string;
  destination: "KITCHEN" | "COUNTER";
  brandColor: string;
  title: string;
  otherScreenUrl?: string;
  otherScreenLabel?: string;
}) {
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [suspended, setSuspended] = useState(false);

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

  async function startItem(itemId: string) {
    await fetch(`/api/order-items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "PREPARING" }),
    });
    load();
  }

  async function finishItem(itemId: string) {
    await fetch(`/api/order-items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "READY" }),
    });
    load();
  }

  async function markDelivered(orderId: string) {
    await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "DELIVERED" }),
    });
    load();
  }

  const tiles = buildTiles(orders, destination);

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
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold" style={{ color: brandColor }}>
          {title}
        </h1>
        {otherScreenUrl && (
          <a href={otherScreenUrl} className="text-base font-medium underline" style={{ color: brandColor }}>
            Ir pra {otherScreenLabel} →
          </a>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {COLUMNS.map((column) => {
          const columnTiles = tiles.filter((t) => t.status === column.status);
          return (
            <div key={column.status} className="rounded-xl bg-white p-3">
              <h2 className="mb-3 text-xl font-semibold text-neutral-700">{column.title}</h2>
              <div className="space-y-3">
                {columnTiles.map((tile) => (
                  <div key={tile.key} className="rounded-lg border-2 border-neutral-200 p-3">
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
                        return (
                          <li
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-neutral-100 p-2.5"
                          >
                            <div className="min-w-0">
                              <p className="text-lg font-medium leading-snug">
                                <strong>{item.quantity}x</strong> {item.nameSnapshot}
                              </p>
                              {item.notes && <p className="text-base text-neutral-500">— {item.notes}</p>}
                            </div>
                            <div className="flex shrink-0 flex-wrap items-center gap-2">
                              {late && (
                                <span className="animate-pulse rounded-full bg-red-600 px-3 py-1.5 text-sm font-semibold text-white">
                                  Atrasado
                                </span>
                              )}
                              {item.status === "PREPARING" && (
                                <span className="animate-pulse rounded-full bg-green-600 px-3 py-1.5 text-sm font-semibold text-white">
                                  Em preparação
                                </span>
                              )}
                              {item.status === "READY" && (
                                <span className="rounded-full bg-green-600 px-3 py-1.5 text-sm font-semibold text-white">
                                  Concluído
                                </span>
                              )}
                              {item.status === "RECEIVED" && !noPrep && (
                                <button
                                  onClick={() => startItem(item.id)}
                                  className="rounded-full px-4 py-2 text-base font-semibold text-white"
                                  style={{ backgroundColor: brandColor }}
                                >
                                  Iniciar preparo
                                </button>
                              )}
                              {(item.status === "PREPARING" || (item.status === "RECEIVED" && noPrep)) && (
                                <button
                                  onClick={() => finishItem(item.id)}
                                  className="rounded-full px-4 py-2 text-base font-semibold text-white"
                                  style={{ backgroundColor: brandColor }}
                                >
                                  Marcar pronto
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                    <p className="mt-2 text-right text-lg font-bold">
                      {formatCents(tile.items.reduce((sum, i) => sum + i.priceCentsSnapshot * i.quantity, 0))}
                    </p>
                    {tile.status === "READY" && tile.allOrderItemsReady && (
                      <button
                        onClick={() => markDelivered(tile.orderId)}
                        className="mt-2 w-full rounded-lg py-3 text-lg font-semibold text-white"
                        style={{ backgroundColor: brandColor }}
                      >
                        Marcar entregue
                      </button>
                    )}
                  </div>
                ))}
                {columnTiles.length === 0 && <p className="text-base text-neutral-400">Nada aqui.</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
