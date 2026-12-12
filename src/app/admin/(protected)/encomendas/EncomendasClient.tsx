"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatCents } from "@/lib/money";
import { ConfirmDialog, type ConfirmRequest } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/Button";
import { acceptTakeawayOrder, declineTakeawayOrder } from "@/lib/actions/takeaway-orders";

type AwaitingOrderView = {
  id: string;
  totalCents: number;
  pickupAt: string;
  notes: string | null;
  customer: { name: string; phone: string } | null;
  items: { id: string; quantity: number; nameSnapshot: string; modifiers: { nameSnapshot: string }[] }[];
};

export function EncomendasClient({ orders }: { orders: AwaitingOrderView[] }) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);

  async function accept(orderId: string) {
    setPendingId(orderId);
    setError(null);
    const res = await acceptTakeawayOrder(orderId);
    setPendingId(null);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.refresh();
  }

  async function decline(orderId: string) {
    setPendingId(orderId);
    setError(null);
    const res = await declineTakeawayOrder(orderId);
    setPendingId(null);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.refresh();
  }

  if (orders.length === 0) {
    return (
      <p className="rounded-xl border border-border bg-surface px-4 py-6 text-center text-sm text-text-muted">
        Nenhum pedido aguardando aprovação.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {error && <p className="text-sm text-danger">{error}</p>}
      {orders.map((order) => (
        <div key={order.id} className="rounded-xl border border-warning/40 bg-warning/10 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-medium text-text">{order.customer?.name ?? "Cliente"}</span>
              {order.customer && <span className="ml-2 text-xs text-text-muted">{order.customer.phone}</span>}
            </div>
            <span className="rounded-full bg-warning/20 px-2 py-0.5 text-xs font-medium text-warning">
              Levantamento:{" "}
              {new Date(order.pickupAt).toLocaleString("pt-PT", {
                day: "2-digit",
                month: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
          <ul className="mt-2 space-y-1 text-sm text-text">
            {order.items.map((item) => (
              <li key={item.id}>
                {item.quantity}x {item.nameSnapshot}
                {item.modifiers.length > 0 && (
                  <span className="text-text-muted"> (+ {item.modifiers.map((m) => m.nameSnapshot).join(", ")})</span>
                )}
              </li>
            ))}
          </ul>
          {order.notes && <p className="mt-1 text-sm text-text-muted">Obs: {order.notes}</p>}
          <div className="mt-2 flex items-center justify-between">
            <p className="font-semibold text-text">{formatCents(order.totalCents)}</p>
            <div className="flex gap-2">
              <Button
                variant="danger"
                size="sm"
                onClick={() =>
                  setConfirming({
                    title: "Recusar pedido",
                    message: "O cliente vai ver o pedido como cancelado. Essa ação não pode ser desfeita.",
                    confirmLabel: "Recusar pedido",
                    danger: true,
                    onConfirm: () => decline(order.id),
                  })
                }
                disabled={pendingId === order.id}
              >
                Recusar
              </Button>
              <Button size="sm" onClick={() => accept(order.id)} loading={pendingId === order.id}>
                {pendingId === order.id ? "A processar..." : "Aceitar"}
              </Button>
            </div>
          </div>
        </div>
      ))}
      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} />
    </div>
  );
}
