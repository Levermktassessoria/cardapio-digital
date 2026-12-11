"use client";

import { useEffect, useRef, useState } from "react";
import { formatCents } from "@/lib/money";
import { resolveWaitingScreenStyle } from "@/lib/waiting-screen-style";

type OrderItemView = {
  id: string;
  nameSnapshot: string;
  quantity: number;
  modifiers: { nameSnapshot: string }[];
};

export type TrackedOrder = {
  id: string;
  status: string;
  totalCents: number;
  pickupAt: string;
  items: OrderItemView[];
  customer: { name: string } | null;
};

const STATUS_LABEL: Record<string, string> = {
  AWAITING_TAKEAWAY_APPROVAL: "Aguardando o restaurante aceitar",
  RECEIVED: "Aceito — a cozinha vai começar a preparar",
  PREPARING: "Em preparação",
  READY: "Pronto para levantamento!",
  DELIVERED: "Levantado — até a próxima!",
  CANCELLED: "Pedido cancelado",
};

const STATUS_COLOR: Record<string, string> = {
  AWAITING_TAKEAWAY_APPROVAL: "bg-sky-100 text-sky-800",
  RECEIVED: "bg-sky-100 text-sky-800",
  PREPARING: "bg-amber-100 text-amber-800",
  READY: "bg-green-100 text-green-800",
  DELIVERED: "bg-neutral-100 text-neutral-600",
  CANCELLED: "bg-red-100 text-red-700",
};

// Diferente do pedido de mesa (que some da tela do cliente assim que
// entregue/cancelado, de propósito, porque o mesmo QR code é reusado por
// clientes diferentes) — aqui o cliente tem um link próprio e fixo pra
// ESSE pedido, então continua vendo o resultado final em vez de a página
// "esquecer" o pedido. Só para de dar polling numa vez que chega a um
// status final — nada mais vai mudar.
export function OrderTrackingView({
  restaurantSlug,
  restaurantName,
  brandColor,
  waitingBackgroundColor,
  waitingButtonColor,
  initialOrder,
}: {
  restaurantSlug: string;
  restaurantName: string;
  brandColor: string;
  waitingBackgroundColor: string | null;
  waitingButtonColor: string;
  initialOrder: TrackedOrder;
}) {
  const waitingStyle = resolveWaitingScreenStyle({ waitingBackgroundColor, waitingButtonColor, brandColor });
  const [order, setOrder] = useState(initialOrder);
  const isFinal = order.status === "DELIVERED" || order.status === "CANCELLED";
  const orderIdRef = useRef(order.id);

  useEffect(() => {
    if (isFinal) return;
    const load = async () => {
      const res = await fetch(`/api/takeaway/orders/${orderIdRef.current}?slug=${restaurantSlug}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      setOrder(data.order);
    };
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, [isFinal, restaurantSlug]);

  return (
    <div
      className="mx-auto min-h-screen max-w-md p-6"
      style={{ backgroundColor: waitingStyle.backgroundColor, color: waitingStyle.textColor }}
    >
      <p className="text-xs opacity-70">{restaurantName}</p>
      <h1 className="mt-1 text-lg font-semibold">Acompanhar pedido</h1>

      <div
        className={`mt-4 rounded-xl px-4 py-3 text-center text-sm font-medium ${
          STATUS_COLOR[order.status] ?? "bg-neutral-100 text-neutral-600"
        }`}
      >
        {STATUS_LABEL[order.status] ?? order.status}
      </div>

      <div className="mt-4 rounded-xl border bg-white p-4 text-sm">
        <p className="text-neutral-500">
          Levantamento:{" "}
          <span className="font-medium text-neutral-900">
            {new Date(order.pickupAt).toLocaleString("pt-PT", {
              day: "2-digit",
              month: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </p>
        <ul className="mt-3 space-y-1 text-neutral-700">
          {order.items.map((item) => (
            <li key={item.id}>
              {item.quantity}x {item.nameSnapshot}
              {item.modifiers.length > 0 && (
                <span className="text-neutral-400"> (+ {item.modifiers.map((m) => m.nameSnapshot).join(", ")})</span>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-center justify-between border-t pt-3 font-semibold text-neutral-900">
          <span>Total (pagar no levantamento)</span>
          <span>{formatCents(order.totalCents)}</span>
        </div>
      </div>

      <a
        href={`/r/${restaurantSlug}/levar`}
        className="mt-4 block w-full touch-manipulation rounded-lg px-4 py-2.5 text-center text-sm font-medium"
        style={{ backgroundColor: waitingStyle.buttonColor, color: waitingStyle.buttonTextColor }}
      >
        Fazer outro pedido
      </a>
    </div>
  );
}
