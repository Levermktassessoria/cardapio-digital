import { prisma } from "@/lib/prisma";
import { getRestaurantFilter } from "@/lib/session";
import { formatCents } from "@/lib/money";
import { parseDateRangeParams, isOrderLate } from "@/lib/order-analytics";
import { getCurrentMinutesInTimezone } from "@/lib/menu-schedule";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { HourlySalesChart } from "@/components/HourlySalesChart";
import { PageClientFilterBar } from "@/components/PageClientFilterBar";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: { from?: string; to?: string };
}) {
  const { session, restaurantId } = await getRestaurantFilter();
  const restaurant = restaurantId ? await prisma.restaurant.findUnique({ where: { id: restaurantId } }) : null;
  const brandColor = restaurant?.brandColor ?? "#171717";
  const timezone = restaurant?.timezone ?? "Europe/Lisbon";
  const scope = restaurantId ? { restaurantId } : {};
  const { fromDate, toDate } = parseDateRangeParams(searchParams.from, searchParams.to);

  const [ordersInRange, soldByItem, viewsByItem, menuItems, orderItemsWithOrder] = await Promise.all([
    prisma.order.findMany({
      where: { ...scope, createdAt: { gte: fromDate, lte: toDate } },
      select: {
        status: true,
        totalCents: true,
        items: { select: { status: true, startedAt: true, readyAt: true, prepTimeMinutesSnapshot: true } },
      },
    }),
    prisma.orderItem.groupBy({
      by: ["menuItemId", "nameSnapshot"],
      where: { order: { ...scope, createdAt: { gte: fromDate, lte: toDate } } },
      _sum: { quantity: true },
    }),
    prisma.menuItemViewEvent.groupBy({
      by: ["menuItemId"],
      where: { menuItem: { ...scope }, viewedAt: { gte: fromDate, lte: toDate } },
      _count: { _all: true },
    }),
    prisma.menuItem.findMany({ where: { ...scope }, select: { id: true, name: true } }),
    prisma.orderItem.findMany({
      where: { order: { ...scope, createdAt: { gte: fromDate, lte: toDate }, status: { not: "CANCELLED" } } },
      select: {
        menuItemId: true,
        nameSnapshot: true,
        quantity: true,
        prepTimeMinutesSnapshot: true,
        startedAt: true,
        readyAt: true,
        order: { select: { createdAt: true } },
      },
    }),
  ]);

  const nameById = new Map(menuItems.map((m) => [m.id, m.name]));
  const soldById = new Map(soldByItem.map((s) => [s.menuItemId, s._sum.quantity ?? 0]));

  const validOrders = ordersInRange.filter((o) => o.status !== "CANCELLED");
  const cancelledCount = ordersInRange.length - validOrders.length;
  const totalOrders = validOrders.length;
  const revenueCents = validOrders.reduce((sum, o) => sum + o.totalCents, 0);
  const lateCount = validOrders.filter(isOrderLate).length;
  const lateRate = totalOrders > 0 ? (lateCount / totalOrders) * 100 : 0;
  const cancelRate = ordersInRange.length > 0 ? (cancelledCount / ordersInRange.length) * 100 : 0;

  const itemsWithPrepTime = orderItemsWithOrder.filter((i) => i.startedAt && i.readyAt);
  const avgPrepMinutes =
    itemsWithPrepTime.length > 0
      ? itemsWithPrepTime.reduce((sum, i) => sum + (i.readyAt!.getTime() - i.startedAt!.getTime()), 0) /
        itemsWithPrepTime.length /
        60000
      : null;

  const topSold = [...soldByItem]
    .sort((a, b) => (b._sum.quantity ?? 0) - (a._sum.quantity ?? 0))
    .slice(0, 5);

  const leastSold = menuItems
    .map((item) => ({ id: item.id, name: item.name, sold: soldById.get(item.id) ?? 0 }))
    .sort((a, b) => a.sold - b.sold)
    .slice(0, 5);

  const topViewed = [...viewsByItem]
    .sort((a, b) => b._count._all - a._count._all)
    .slice(0, 5)
    .map((v) => ({
      id: v.menuItemId,
      name: nameById.get(v.menuItemId) ?? "—",
      views: v._count._all,
      sold: soldById.get(v.menuItemId) ?? 0,
    }));

  // vendas por hora do dia (no fuso do restaurante, ou Lisboa na visão
  // agregada de todos os clientes), pra ver os horários de pico
  const hourBuckets = Array.from({ length: 24 }, (_, hour) => ({ hour, qty: 0 }));
  for (const item of orderItemsWithOrder) {
    const hour = Math.floor(getCurrentMinutesInTimezone(timezone, item.order.createdAt) / 60);
    hourBuckets[hour].qty += item.quantity;
  }

  // pontualidade por prato: de quantas vezes esse prato já foi preparado até
  // o fim, quantas saíram dentro do próprio tempo de preparo (contado a
  // partir de quando a cozinha/balcão clicou em "iniciar preparo" nele)
  const punctualityByItem = new Map<string, { name: string; total: number; onTime: number }>();
  for (const item of itemsWithPrepTime) {
    const durationMinutes = (item.readyAt!.getTime() - item.startedAt!.getTime()) / 60000;
    const entry = punctualityByItem.get(item.menuItemId) ?? {
      name: item.nameSnapshot,
      total: 0,
      onTime: 0,
    };
    entry.total += 1;
    if (durationMinutes <= item.prepTimeMinutesSnapshot) entry.onTime += 1;
    punctualityByItem.set(item.menuItemId, entry);
  }
  const punctualityRows = Array.from(punctualityByItem.entries())
    .map(([id, v]) => ({ id, ...v, rate: v.total > 0 ? (v.onTime / v.total) * 100 : 0 }))
    .sort((a, b) => a.rate - b.rate)
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {session.user.role === "SUPER_ADMIN" && (
        <PageClientFilterBar currentRestaurantName={session.user.restaurantName} />
      )}
      {!restaurantId && (
        <p className="rounded-xl border border-dashed bg-white px-4 py-2 text-sm text-neutral-500">
          Visão agregada de todos os clientes — busque um cliente acima pra ver só o dele.
        </p>
      )}
      <DateRangeFilter brandColor={brandColor} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-neutral-500">Pedidos no período</p>
          <p className="text-2xl font-semibold">{totalOrders}</p>
        </div>
        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-neutral-500">Faturação no período</p>
          <p className="text-2xl font-semibold">{formatCents(revenueCents)}</p>
        </div>
        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-neutral-500">Taxa de atraso</p>
          <p className="text-2xl font-semibold">{lateRate.toFixed(0)}%</p>
        </div>
        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-neutral-500">Taxa de cancelamento</p>
          <p className="text-2xl font-semibold">{cancelRate.toFixed(0)}%</p>
        </div>
        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-neutral-500">Tempo médio de preparo</p>
          <p className="text-2xl font-semibold">
            {avgPrepMinutes !== null ? `${avgPrepMinutes.toFixed(0)} min` : "—"}
          </p>
        </div>
      </div>

      <div className="rounded-xl border bg-white p-4">
        <h2 className="font-medium">Vendas por hora do dia</h2>
        <p className="mb-3 text-xs text-neutral-400">Quantidade de itens vendidos, somada por horário</p>
        <HourlySalesChart data={hourBuckets} brandColor={brandColor} />
      </div>

      <div className="rounded-xl border bg-white p-4">
        <h2 className="mb-3 font-medium">Pratos mais vendidos</h2>
        {topSold.length === 0 && <p className="text-sm text-neutral-500">Sem pedidos nesse período.</p>}
        <ol className="space-y-2">
          {topSold.map((item, i) => (
            <li key={item.menuItemId} className="flex items-center justify-between text-sm">
              <span>
                {i + 1}. {item.nameSnapshot}
              </span>
              <span className="font-medium">{item._sum.quantity} vendidos</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border bg-white p-4">
          <h2 className="mb-3 font-medium">Mais vistos no cardápio</h2>
          {topViewed.length === 0 && (
            <p className="text-sm text-neutral-500">
              Sem visualizações nesse período — aparece conforme os clientes abrem o cardápio.
            </p>
          )}
          {topViewed.length > 0 && (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-neutral-400">
                  <th className="pb-2 font-normal">Prato</th>
                  <th className="pb-2 font-normal">Vistos</th>
                  <th className="pb-2 font-normal">Pedidos</th>
                  <th className="pb-2 font-normal">Conversão</th>
                </tr>
              </thead>
              <tbody>
                {topViewed.map((item) => (
                  <tr key={item.id} className="border-t">
                    <td className="py-2">{item.name}</td>
                    <td className="py-2">{item.views}</td>
                    <td className="py-2">{item.sold}</td>
                    <td className="py-2">{item.views > 0 ? ((item.sold / item.views) * 100).toFixed(0) : 0}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="rounded-xl border bg-white p-4">
          <h2 className="mb-3 font-medium">Menos pedidos</h2>
          <p className="mb-2 text-xs text-neutral-400">Candidatos a destacar, trocar foto ou tirar do cardápio</p>
          <ol className="space-y-2">
            {leastSold.map((item, i) => (
              <li key={item.id} className="flex items-center justify-between text-sm">
                <span>
                  {i + 1}. {item.name}
                </span>
                <span className="font-medium">{item.sold} vendidos</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="rounded-xl border bg-white p-4">
        <h2 className="font-medium">Pontualidade por prato</h2>
        <p className="mb-3 text-xs text-neutral-400">
          Dos pedidos já concluídos com esse prato, quantos saíram dentro do tempo de preparo
          configurado — contado a partir de quando a cozinha/balcão iniciou o preparo dele
        </p>
        {punctualityRows.length === 0 && (
          <p className="text-sm text-neutral-500">Ainda sem pratos concluídos nesse período.</p>
        )}
        {punctualityRows.length > 0 && (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-neutral-400">
                <th className="pb-2 font-normal">Prato</th>
                <th className="pb-2 font-normal">Pratos concluídos</th>
                <th className="pb-2 font-normal">No prazo</th>
              </tr>
            </thead>
            <tbody>
              {punctualityRows.map((row) => (
                <tr key={row.id} className="border-t">
                  <td className="py-2">{row.name}</td>
                  <td className="py-2">{row.total}</td>
                  <td className="py-2">
                    <span className={row.rate < 70 ? "font-medium text-red-600" : ""}>
                      {row.rate.toFixed(0)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
