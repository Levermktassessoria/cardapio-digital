import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { formatCents } from "@/lib/money";

export default async function DashboardPage() {
  const session = await requireSession();
  const restaurantId = session.user.restaurantId;

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [todayOrders, topItems, mostViewed, soldByItem] = await Promise.all([
    prisma.order.findMany({
      where: { restaurantId, createdAt: { gte: startOfDay }, status: { not: "CANCELLED" } },
    }),
    prisma.orderItem.groupBy({
      by: ["menuItemId", "nameSnapshot"],
      where: { order: { restaurantId } },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
    prisma.menuItem.findMany({
      where: { restaurantId, viewCount: { gt: 0 } },
      orderBy: { viewCount: "desc" },
      take: 5,
      select: { id: true, name: true, viewCount: true },
    }),
    prisma.orderItem.groupBy({
      by: ["menuItemId"],
      where: { order: { restaurantId } },
      _sum: { quantity: true },
    }),
  ]);

  const soldByItemId = new Map(soldByItem.map((s) => [s.menuItemId, s._sum.quantity ?? 0]));
  const todayRevenueCents = todayOrders.reduce((sum, o) => sum + o.totalCents, 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-neutral-500">Pedidos hoje</p>
          <p className="text-2xl font-semibold">{todayOrders.length}</p>
        </div>
        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-neutral-500">Faturação hoje</p>
          <p className="text-2xl font-semibold">{formatCents(todayRevenueCents)}</p>
        </div>
      </div>

      <div className="rounded-xl border bg-white p-4">
        <h2 className="mb-3 font-medium">Pratos mais vendidos</h2>
        {topItems.length === 0 && <p className="text-sm text-neutral-500">Ainda sem pedidos.</p>}
        <ol className="space-y-2">
          {topItems.map((item, i) => (
            <li key={item.menuItemId} className="flex items-center justify-between text-sm">
              <span>
                {i + 1}. {item.nameSnapshot}
              </span>
              <span className="font-medium">{item._sum.quantity} vendidos</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="rounded-xl border bg-white p-4">
        <h2 className="mb-3 font-medium">Mais vistos no cardápio</h2>
        {mostViewed.length === 0 && (
          <p className="text-sm text-neutral-500">
            Ainda sem visualizações — isso aparece conforme os clientes abrem o cardápio.
          </p>
        )}
        {mostViewed.length > 0 && (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-neutral-400">
                <th className="pb-2 font-normal">Prato</th>
                <th className="pb-2 font-normal">Visualizações</th>
                <th className="pb-2 font-normal">Pedidos</th>
                <th className="pb-2 font-normal">Conversão</th>
              </tr>
            </thead>
            <tbody>
              {mostViewed.map((item) => {
                const sold = soldByItemId.get(item.id) ?? 0;
                const conversion = item.viewCount > 0 ? (sold / item.viewCount) * 100 : 0;
                return (
                  <tr key={item.id} className="border-t">
                    <td className="py-2">{item.name}</td>
                    <td className="py-2">{item.viewCount}</td>
                    <td className="py-2">{sold}</td>
                    <td className="py-2">{conversion.toFixed(0)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
