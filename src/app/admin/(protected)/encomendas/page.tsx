import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { formatCents } from "@/lib/money";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EncomendasClient } from "./EncomendasClient";

const ORDER_STATUS_LABEL: Record<string, string> = {
  RECEIVED: "Recebido",
  PREPARING: "Em preparação",
  READY: "Pronto",
  DELIVERED: "Concluído",
  CANCELLED: "Cancelado",
};

export default async function EncomendasPage() {
  const { restaurantId } = await getRestaurantFilter();
  if (!restaurantId) return <SearchClientPlaceholder what="as encomendas" />;
  await requireFeaturePage("encomendas");

  const orders = await prisma.order.findMany({
    where: { restaurantId, orderType: "TAKEAWAY" },
    include: { items: { include: { modifiers: true } }, customer: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const awaiting = orders.filter((o) => o.status === "AWAITING_TAKEAWAY_APPROVAL");
  const inProgress = orders.filter((o) => o.status !== "AWAITING_TAKEAWAY_APPROVAL");

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-text">Encomendas</h1>
        <p className="mt-1 text-sm text-text-muted">
          Pedidos pra levar — aguardando aprovação e já em andamento.
        </p>
      </div>

      <div>
        <h2 className="mb-2 text-sm font-semibold text-text">Aguardando aprovação</h2>
        <EncomendasClient
          orders={awaiting.map((o) => ({
            id: o.id,
            totalCents: o.totalCents,
            pickupAt: o.pickupAt!.toISOString(),
            notes: o.notes,
            customer: o.customer ? { name: o.customer.name, phone: o.customer.phone } : null,
            items: o.items.map((i) => ({
              id: i.id,
              quantity: i.quantity,
              nameSnapshot: i.nameSnapshot,
              modifiers: i.modifiers.map((m) => ({ nameSnapshot: m.nameSnapshot })),
            })),
          }))}
        />
      </div>

      <div>
        <h2 className="mb-2 text-sm font-semibold text-text">Em andamento / histórico</h2>
        <div className="space-y-2">
          {inProgress.length === 0 ? (
            <Card className="text-center">
              <p className="text-sm text-text-muted">Nenhum pedido de takeaway aprovado ainda.</p>
            </Card>
          ) : (
            inProgress.map((order) => (
              <Card key={order.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-medium text-text">{order.customer?.name ?? "Cliente"}</span>
                    <span className="ml-2 text-xs text-text-muted">
                      Levantamento:{" "}
                      {order.pickupAt?.toLocaleString("pt-PT", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <Badge status="neutral">{ORDER_STATUS_LABEL[order.status] ?? order.status}</Badge>
                </div>
                <ul className="mt-2 space-y-1 text-sm text-text-muted">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      {item.quantity}x {item.nameSnapshot}
                      {item.modifiers.length > 0 && (
                        <span className="text-text-muted">
                          {" "}
                          (+ {item.modifiers.map((m) => m.nameSnapshot).join(", ")})
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-right text-sm font-semibold text-text">{formatCents(order.totalCents)}</p>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
