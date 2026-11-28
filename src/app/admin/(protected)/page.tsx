import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { formatCents } from "@/lib/money";

export default async function DashboardPage() {
  const session = await requireSession();
  const restaurantId = session.user.restaurantId;

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [todayOrders, topItems] = await Promise.all([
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
  ]);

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
    </div>
  );
}
