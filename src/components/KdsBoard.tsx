"use client";

import { useCallback, useEffect, useState } from "react";
import { formatCents } from "@/lib/money";
import { isOrderLate } from "@/lib/order-analytics";

type OrderView = {
  id: string;
  status: string;
  notes: string | null;
  totalCents: number;
  createdAt: string;
  readyAt: string | null;
  table: { label: string };
  items: { nameSnapshot: string; quantity: number; notes: string | null; prepTimeMinutesSnapshot: number }[];
};

function computeLate(order: OrderView) {
  return isOrderLate({
    status: order.status,
    createdAt: new Date(order.createdAt),
    readyAt: order.readyAt ? new Date(order.readyAt) : null,
    items: order.items,
  });
}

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

  const load = useCallback(async () => {
    const res = await fetch(
      `/api/orders?restaurantId=${restaurantId}&destination=${destination}&activeOnly=true`,
      { cache: "no-store" }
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
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold" style={{ color: brandColor }}>
          {title}
        </h1>
        {otherScreenUrl && (
          <a href={otherScreenUrl} className="text-sm underline" style={{ color: brandColor }}>
            Ir pra {otherScreenLabel} →
          </a>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {COLUMNS.map((column) => (
          <div key={column.status} className="rounded-xl bg-white p-3">
            <h2 className="mb-3 font-medium text-neutral-700">{column.title}</h2>
            <div className="space-y-3">
              {orders
                .filter((o) => o.status === column.status)
                .map((order) => {
                  const ready = column.status === "READY";
                  const late = !ready && computeLate(order);
                  const cardStyle = ready
                    ? "border-green-400 bg-green-50"
                    : late
                      ? "border-red-400 bg-red-50"
                      : "border-neutral-200";
                  return (
                    <div key={order.id} className={`rounded-lg border-2 p-3 transition-colors ${cardStyle}`}>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{order.table.label}</span>
                        <span className="flex items-center gap-1.5 text-xs text-neutral-400">
                          {late && (
                            <span className="rounded-full bg-red-600 px-1.5 py-0.5 font-medium text-white">
                              Atrasado
                            </span>
                          )}
                          {ready && (
                            <span className="rounded-full bg-green-600 px-1.5 py-0.5 font-medium text-white">
                              Pronto
                            </span>
                          )}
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
                  );
                })}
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
