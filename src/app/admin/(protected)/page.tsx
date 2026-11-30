import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { formatCents } from "@/lib/money";
import { parseDateRangeParams, isOrderLate } from "@/lib/order-analytics";
import { DateRangeFilter } from "@/components/DateRangeFilter";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: { from?: string; to?: string };
}) {
  const session = await requireSession();
  const restaurantId = session.user.restaurantId;
  const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } });
  const brandColor = restaurant?.brandColor ?? "#171717";
  const { fromDate, toDate } = parseDateRangeParams(searchParams.from, searchParams.to);

  const [ordersInRange, soldByItem, viewsByItem, menuItems] = await Promise.all([
    prisma.order.findMany({
      where: { restaurantId, createdAt: { gte: fromDate, lte: toDate } },
      select: { status: true, totalCents: true, createdAt: true, readyAt: true },
    }),
    prisma.orderItem.groupBy({
      by: ["menuItemId", "nameSnapshot"],
      where: { order: { restaurantId, createdAt: { gte: fromDate, lte: toDate } } },
      _sum: { quantity: true },
    }),
    prisma.menuItemViewEvent.groupBy({
      by: ["menuItemId"],
      where: { menuItem: { restaurantId }, viewedAt: { gte: fromDate, lte: toDate } },
      _count: { _all: true },
    }),
    prisma.menuItem.findMany({ where: { restaurantId }, select: { id: true, name: true } }),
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
  const withPrepTime = validOrders.filter((o) => o.readyAt);
  const avgPrepMinutes =
    withPrepTime.length > 0
      ? withPrepTime.reduce((sum, o) => sum + (o.readyAt!.getTime() - o.createdAt.getTime()), 0) /
        withPrepTime.length /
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

  return (
    <div className="space-y-6">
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
    </div>
  );
}
