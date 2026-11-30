import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { formatCents } from "@/lib/money";
import { parseDateRangeParams, isOrderLate } from "@/lib/order-analytics";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { StatusFilterChips } from "./StatusFilterChips";

const STATUS_LABEL: Record<string, string> = {
  RECEIVED: "Recebido",
  PREPARING: "Em preparação",
  READY: "Pronto",
  DELIVERED: "Concluído",
  CANCELLED: "Cancelado",
};

export default async function PedidosPage({
  searchParams,
}: {
  searchParams: { from?: string; to?: string; status?: string };
}) {
  const session = await requireSession();
  const restaurantId = session.user.restaurantId;
  const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } });
  const brandColor = restaurant?.brandColor ?? "#171717";
  const { fromDate, toDate } = parseDateRangeParams(searchParams.from, searchParams.to);

  let statusFilter: Record<string, unknown> = {};
  if (searchParams.status === "late") {
    statusFilter = { status: { in: ["RECEIVED", "PREPARING"] } };
  } else if (searchParams.status === "ready") {
    statusFilter = { status: "READY" };
  } else if (searchParams.status === "delivered") {
    statusFilter = { status: "DELIVERED" };
  } else if (searchParams.status === "cancelled") {
    statusFilter = { status: "CANCELLED" };
  }

  let orders = await prisma.order.findMany({
    where: {
      restaurantId,
      createdAt: { gte: fromDate, lte: toDate },
      ...statusFilter,
    },
    include: { items: true, table: true },
    orderBy: { createdAt: "desc" },
    take: searchParams.status === "late" ? 1000 : 200,
  });

  // "atrasado" depende do tempo de preparo de cada prato do pedido, não dá
  // pra filtrar isso direto no banco — filtra aqui depois de buscar.
  if (searchParams.status === "late") {
    orders = orders.filter(isOrderLate).slice(0, 200);
  }

  return (
    <div className="space-y-4">
      <DateRangeFilter brandColor={brandColor} />
      <StatusFilterChips brandColor={brandColor} />

      <div className="space-y-2">
        {orders.length === 0 && (
          <p className="rounded-xl border bg-white p-4 text-sm text-neutral-500">
            Nenhum pedido nesse período/filtro.
          </p>
        )}
        {orders.map((order) => {
          const late = isOrderLate(order);
          const prepMinutes = order.readyAt
            ? Math.round((order.readyAt.getTime() - order.createdAt.getTime()) / 60000)
            : null;
          return (
            <div key={order.id} className="rounded-xl border bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-medium">{order.table.label}</span>
                  <span className="ml-2 text-xs text-neutral-400">
                    {order.createdAt.toLocaleString("pt-PT", {
                      day: "2-digit",
                      month: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {late && order.status !== "CANCELLED" && (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                      Atrasado
                    </span>
                  )}
                  <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-700">
                    {STATUS_LABEL[order.status] ?? order.status}
                  </span>
                  {prepMinutes !== null && (
                    <span className="text-xs text-neutral-400">{prepMinutes} min de preparo</span>
                  )}
                </div>
              </div>
              <ul className="mt-2 text-sm text-neutral-600">
                {order.items.map((item) => (
                  <li key={item.id}>
                    {item.quantity}x {item.nameSnapshot}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-right text-sm font-semibold">{formatCents(order.totalCents)}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
