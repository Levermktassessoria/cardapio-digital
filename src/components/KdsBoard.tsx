"use client";

import { useCallback, useEffect, useState } from "react";
import { formatCents } from "@/lib/money";

type OrderView = {
  id: string;
  status: string;
  notes: string | null;
  totalCents: number;
  createdAt: string;
  table: { label: string };
  items: { nameSnapshot: string; quantity: number; notes: string | null }[];
};

const COLUMNS: { status: string; title: string }[] = [
  { status: "RECEIVED", title: "Recebidos" },
  { status: "PREPARING", title: "Em preparação" },
  { status: "READY", title: "Prontos" },
];

const NEXT_STATUS: Record<string, string> = {
  RECEIVED: "PREPARING",
  PREPARING: "READY",
  READY: "DELIVERED",
};

const NEXT_LABEL: Record<string, string> = {
  RECEIVED: "Iniciar preparo",
  PREPARING: "Marcar pronto",
  READY: "Marcar entregue",
};

export function KdsBoard({
  restaurantId,
  destination,
  brandColor,
  title,
}: {
  restaurantId: string;
  destination: "KITCHEN" | "COUNTER";
  brandColor: string;
  title: string;
}) {
  const [orders, setOrders] = useState<OrderView[]>([]);

  const load = useCallback(async () => {
    const res = await fetch(
      `/api/orders?restaurantId=${restaurantId}&destination=${destination}&activeOnly=true`
    );
    if (!res.ok) return;
    const data = await res.json();
    setOrders(data.orders);
  }, [restaurantId, destination]);

  useEffect(() => {
    load();
    const interval = setInterval(load, 4000);
    return () => clearInterval(interval);
  }, [load]);

  async function advance(order: OrderView) {
    const next = NEXT_STATUS[order.status];
    if (!next) return;
    await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    load();
  }

  return (
    <div className="min-h-screen bg-neutral-100 p-4">
      <h1 className="mb-4 text-xl font-semibold" style={{ color: brandColor }}>
        {title}
      </h1>
      <div className="grid gap-4 md:grid-cols-3">
        {COLUMNS.map((column) => (
          <div key={column.status} className="rounded-xl bg-white p-3">
            <h2 className="mb-3 font-medium text-neutral-700">{column.title}</h2>
            <div className="space-y-3">
              {orders
                .filter((o) => o.status === column.status)
                .map((order) => (
                  <div key={order.id} className="rounded-lg border p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{order.table.label}</span>
                      <span className="text-xs text-neutral-400">
                        {new Date(order.createdAt).toLocaleTimeString("pt-PT", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <ul className="mt-2 text-sm">
                      {order.items.map((item, i) => (
                        <li key={i}>
                          <strong>{item.quantity}x</strong> {item.nameSnapshot}
                          {item.notes && <span className="text-neutral-500"> — {item.notes}</span>}
                        </li>
                      ))}
                    </ul>
                    {order.notes && (
                      <p className="mt-1 text-xs italic text-neutral-500">Obs: {order.notes}</p>
                    )}
                    <p className="mt-2 text-sm font-semibold">{formatCents(order.totalCents)}</p>
                    {NEXT_STATUS[order.status] && (
                      <button
                        onClick={() => advance(order)}
                        className="mt-2 w-full rounded-lg py-2 text-sm font-medium text-white"
                        style={{ backgroundColor: brandColor }}
                      >
                        {NEXT_LABEL[order.status]}
                      </button>
                    )}
                  </div>
                ))}
              {orders.filter((o) => o.status === column.status).length === 0 && (
                <p className="text-sm text-neutral-400">Nada aqui.</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
