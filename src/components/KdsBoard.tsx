"use client";

import { useCallback, useEffect, useState } from "react";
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
                      onClick={isReady ? () => deliverTile(tile) : undefined}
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
                              ? noPrep
                                ? "Toque quando pronto"
                                : "Toque pra iniciar"
                              : item.status === "PREPARING"
                                ? "Toque quando pronto"
                                : "Toque pra entregar";
                          return (
                            <li
                              key={item.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                advanceItem(item);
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
                    </div>
                  );
                })}
                {columnTiles.length === 0 && <p className="text-base text-neutral-400">Nada aqui.</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
