import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { formatCents } from "@/lib/money";
import { parseDateRangeParams, isOrderLate, isItemLate, orderLabel } from "@/lib/order-analytics";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { StatusFilterChips } from "./StatusFilterChips";

const ORDER_STATUS_LABEL: Record<string, string> = {
  RECEIVED: "Recebido",
  PREPARING: "Em preparação",
  READY: "Pronto",
  DELIVERED: "Concluído",
  CANCELLED: "Cancelado",
  PENDING_CONFIRMATION: "Aguardando confirmação",
  AWAITING_TAKEAWAY_APPROVAL: "Aguardando aprovação (takeaway)",
};

const ITEM_STATUS_LABEL: Record<string, string> = {
  RECEIVED: "Recebido",
  PREPARING: "Em preparação",
  READY: "Pronto",
  DELIVERED: "Entregue",
};

export default async function PedidosPage({
  searchParams,
}: {
  searchParams: { from?: string; to?: string; status?: string };
}) {
  const { restaurantId } = await getRestaurantFilter();
  if (restaurantId) await requireFeaturePage("pedidos");
  const restaurant = restaurantId ? await prisma.restaurant.findUnique({ where: { id: restaurantId } }) : null;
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
      ...(restaurantId ? { restaurantId } : {}),
      createdAt: { gte: fromDate, lte: toDate },
      ...statusFilter,
    },
    include: {
      items: { include: { modifiers: true } },
      table: true,
      customer: true,
      restaurant: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: searchParams.status === "late" ? 1000 : 200,
  });

  // "atrasado" depende do tempo de preparo de cada prato (contado a partir
  // de quando a cozinha/balcão iniciou), não dá pra filtrar isso direto no
  // banco — filtra aqui depois de buscar.
  if (searchParams.status === "late") {
    orders = orders.filter(isOrderLate).slice(0, 200);
  }

  // Pedido só de peças inclusas no Rodízio (0€, já cobertas pelo produto de
  // entrada) não soma nada de novo — mostrar um card vazio com "0,00 €"
  // toda vez que o cliente pede mais peças só gera ruído.
  orders = orders.filter((order) => order.items.some((item) => !item.isRodizioInclusion));

  return (
    <div className="space-y-4">
      {!restaurantId && (
        <p className="rounded-xl border border-dashed bg-white px-4 py-2 text-sm text-neutral-500">
          Visão agregada de todos os clientes — busque um cliente no topo pra ver só o dele.
        </p>
      )}
      <DateRangeFilter brandColor={brandColor} />
      <StatusFilterChips brandColor={brandColor} />

      <div className="space-y-2">
        {orders.length === 0 && (
          <p className="rounded-xl border bg-white p-4 text-sm text-neutral-500">
            Nenhum pedido nesse período/filtro.
          </p>
        )}
        {orders.map((order) => {
          const anyLate = isOrderLate(order);
          return (
            <div key={order.id} className="rounded-xl border bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-medium">
                    {orderLabel(order)}
                  </span>
                  {!restaurantId && (
                    <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-500">
                      {order.restaurant.name}
                    </span>
                  )}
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
                  {anyLate && order.status !== "CANCELLED" && (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                      Teve prato atrasado
                    </span>
                  )}
                  <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-700">
                    {ORDER_STATUS_LABEL[order.status] ?? order.status}
                  </span>
                </div>
              </div>
              <ul className="mt-2 space-y-1 text-sm text-neutral-600">
                {/* peças inclusas no Rodízio não entram na lista — já estão
                    cobertas pelo valor do próprio produto "Rodízio" */}
                {order.items.filter((item) => !item.isRodizioInclusion).map((item) => {
                  const late = isItemLate(item);
                  const prepMinutes =
                    item.startedAt && item.readyAt
                      ? Math.round((item.readyAt.getTime() - item.startedAt.getTime()) / 60000)
                      : null;
                  return (
                    <li key={item.id} className="flex items-center justify-between gap-2">
                      <span>
                        {item.quantity}x {item.nameSnapshot}
                        {item.modifiers.length > 0 && (
                          <span className="text-neutral-400">
                            {" "}
                            (+ {item.modifiers.map((m) => m.nameSnapshot).join(", ")})
                          </span>
                        )}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 text-xs">
                        {late && order.status !== "CANCELLED" && (
                          <span className="rounded-full bg-red-600 px-1.5 py-0.5 font-medium text-white">
                            Atrasado
                          </span>
                        )}
                        <span className="text-neutral-400">{ITEM_STATUS_LABEL[item.status] ?? item.status}</span>
                        {prepMinutes !== null && <span className="text-neutral-400">· {prepMinutes} min</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-right text-sm font-semibold">{formatCents(order.totalCents)}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
