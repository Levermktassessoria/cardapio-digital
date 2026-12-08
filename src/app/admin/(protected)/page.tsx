import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { formatCents } from "@/lib/money";
import {
  parseDateRangeParams,
  isOrderLate,
  dateKeysInRange,
  getLocalDateParts,
  WEEKDAY_ORDER_MON_FIRST,
} from "@/lib/order-analytics";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { SalesCalendarChart } from "@/components/SalesCalendarChart";
import { getCancellationReasonStats } from "@/lib/actions/cancellation-reasons";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: { from?: string; to?: string };
}) {
  const { restaurantId } = await getRestaurantFilter();
  if (restaurantId) await requireFeaturePage("dashboard", "/admin/conta");
  const restaurant = restaurantId ? await prisma.restaurant.findUnique({ where: { id: restaurantId } }) : null;
  const brandColor = restaurant?.brandColor ?? "#171717";
  const timezone = restaurant?.timezone ?? "Europe/Lisbon";
  const scope = restaurantId ? { restaurantId } : {};
  const { fromStr, toStr, fromDate, toDate } = parseDateRangeParams(searchParams.from, searchParams.to);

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

  const cancellationReasonStats = restaurantId
    ? await getCancellationReasonStats(restaurantId, fromDate, toDate)
    : [];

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

  // vendas por dia real do período x hora (no fuso do restaurante) — um
  // grupo de barras por dia do calendário, não "segunda genérica", pra ver
  // o horário de pico de cada dia específico. Guarda também quais pratos
  // formam cada barra (dia+hora), pra abrir ao clicar.
  type DishQty = { name: string; qty: number };
  const dishMapsByDayHour = new Map<string, Map<string, DishQty>>();
  const dayTotals = new Map<string, number>();
  const hourTotalsByDay = new Map<string, number[]>();

  for (const dateKey of dateKeysInRange(fromStr, toStr)) {
    hourTotalsByDay.set(dateKey, Array(24).fill(0));
    dayTotals.set(dateKey, 0);
  }

  // card "prato mais vendido por dia da semana" — padrão recorrente
  // (todas as segundas somadas, todas as terças somadas...), diferente do
  // gráfico acima que é por dia real do calendário.
  const dishMapsByWeekday = new Map<string, Map<string, DishQty>>();

  for (const item of orderItemsWithOrder) {
    const { dateKey, hour, weekdayEn } = getLocalDateParts(timezone, item.order.createdAt);
    const dishKey = item.menuItemId ?? item.nameSnapshot;

    const hourTotals = hourTotalsByDay.get(dateKey);
    if (hourTotals) {
      hourTotals[hour] += item.quantity;
      dayTotals.set(dateKey, (dayTotals.get(dateKey) ?? 0) + item.quantity);

      const dhKey = `${dateKey}:${hour}`;
      if (!dishMapsByDayHour.has(dhKey)) dishMapsByDayHour.set(dhKey, new Map());
      const dhMap = dishMapsByDayHour.get(dhKey)!;
      const dhEntry = dhMap.get(dishKey) ?? { name: item.nameSnapshot, qty: 0 };
      dhEntry.qty += item.quantity;
      dhMap.set(dishKey, dhEntry);
    }

    if (!dishMapsByWeekday.has(weekdayEn)) dishMapsByWeekday.set(weekdayEn, new Map());
    const wMap = dishMapsByWeekday.get(weekdayEn)!;
    const wEntry = wMap.get(dishKey) ?? { name: item.nameSnapshot, qty: 0 };
    wEntry.qty += item.quantity;
    wMap.set(dishKey, wEntry);
  }

  const WEEKDAY_SHORT_BY_IDX = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const salesDays = Array.from(hourTotalsByDay.entries()).map(([dateKey, hourQtys]) => {
    const [y, m, d] = dateKey.split("-").map(Number);
    // meio-dia UTC só pra descobrir o dia da semana sem risco de cair no
    // dia anterior/seguinte por causa de fuso horário
    const weekdayIdx = new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
    return {
      dateKey,
      dayLabel: `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`,
      weekdayShort: WEEKDAY_SHORT_BY_IDX[weekdayIdx],
      total: dayTotals.get(dateKey) ?? 0,
      hours: hourQtys.map((qty, hour) => ({
        hour,
        qty,
        dishes: Array.from(dishMapsByDayHour.get(`${dateKey}:${hour}`)?.values() ?? []).sort(
          (a, b) => b.qty - a.qty
        ),
      })),
    };
  });

  const bestDay =
    salesDays.length > 0 ? salesDays.reduce((best, d) => (d.total > best.total ? d : best)) : null;

  const topDishesByWeekday = WEEKDAY_ORDER_MON_FIRST.map((weekdayEn) => {
    const map = dishMapsByWeekday.get(weekdayEn) ?? new Map<string, DishQty>();
    const top3 = Array.from(map.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 3);
    return { weekdayEn, top3 };
  });
  const WEEKDAY_LABEL: Record<string, string> = {
    Mon: "Segunda",
    Tue: "Terça",
    Wed: "Quarta",
    Thu: "Quinta",
    Fri: "Sexta",
    Sat: "Sábado",
    Sun: "Domingo",
  };

  // pontualidade por prato: de quantas vezes esse prato já foi preparado até
  // o fim, quantas saíram dentro do próprio tempo de preparo (contado a
  // partir de quando a cozinha/balcão clicou em "iniciar preparo" nele)
  const punctualityByItem = new Map<string, { name: string; total: number; onTime: number }>();
  for (const item of itemsWithPrepTime) {
    // prato pode ter sido apagado do cardápio depois do pedido — nesse caso
    // menuItemId vem null, então agrupa pelo nome snapshot (mesmo critério
    // já usado em dishKey acima) pra não misturar pratos diferentes na
    // mesma linha
    const dishKey = item.menuItemId ?? item.nameSnapshot;
    const durationMinutes = (item.readyAt!.getTime() - item.startedAt!.getTime()) / 60000;
    const entry = punctualityByItem.get(dishKey) ?? {
      name: item.nameSnapshot,
      total: 0,
      onTime: 0,
    };
    entry.total += 1;
    if (durationMinutes <= item.prepTimeMinutesSnapshot) entry.onTime += 1;
    punctualityByItem.set(dishKey, entry);
  }
  const punctualityRows = Array.from(punctualityByItem.entries())
    .map(([id, v]) => ({ id, ...v, rate: v.total > 0 ? (v.onTime / v.total) * 100 : 0 }))
    .sort((a, b) => a.rate - b.rate)
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {!restaurantId && (
        <p className="rounded-xl border border-dashed bg-white px-4 py-2 text-sm text-neutral-500">
          Visão agregada de todos os clientes — busque um cliente no topo pra ver só o dele.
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
        <h2 className="font-medium">Vendas por dia e hora</h2>
        <p className="mb-3 text-xs text-neutral-400">
          Um grupo de barras por dia do período, 24h cada — clique numa barra pra ver os pratos daquele horário
        </p>
        {bestDay && bestDay.total > 0 && (
          <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            🏆 {bestDay.weekdayShort}, {bestDay.dayLabel}: dia com mais vendas no período ({bestDay.total}{" "}
            {bestDay.total === 1 ? "item vendido" : "itens vendidos"})
          </p>
        )}
        <SalesCalendarChart days={salesDays} brandColor={brandColor} />
      </div>

      <div className="rounded-xl border bg-white p-4">
        <h2 className="font-medium">Mais vendidos por dia da semana</h2>
        <p className="mb-3 text-xs text-neutral-400">
          Top 3 de cada dia, somando todas as ocorrências desse dia no período
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {topDishesByWeekday.map(({ weekdayEn, top3 }) => (
            <div key={weekdayEn} className="rounded-lg border p-3">
              <p className="mb-2 text-sm font-medium text-neutral-900">{WEEKDAY_LABEL[weekdayEn]}</p>
              {top3.length === 0 ? (
                <p className="text-xs text-neutral-400">Sem pedidos</p>
              ) : (
                <ol className="space-y-1">
                  {top3.map((dish, i) => (
                    <li key={`${weekdayEn}-${dish.name}-${i}`} className="flex items-center justify-between text-xs">
                      <span className="truncate pr-2">
                        {i + 1}. {dish.name}
                      </span>
                      <span className="shrink-0 font-medium text-neutral-600">{dish.qty}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border bg-white p-4">
        <h2 className="mb-3 font-medium">Pratos mais vendidos</h2>
        {topSold.length === 0 && <p className="text-sm text-neutral-500">Sem pedidos nesse período.</p>}
        <ol className="space-y-2">
          {topSold.map((item, i) => (
            <li key={`${item.menuItemId}-${item.nameSnapshot}`} className="flex items-center justify-between text-sm">
              <span>
                {i + 1}. {item.nameSnapshot}
              </span>
              <span className="font-medium">{item._sum.quantity} vendidos</span>
            </li>
          ))}
        </ol>
      </div>

      {cancelledCount > 0 && (
        <div className="rounded-xl border bg-white p-4">
          <h2 className="mb-1 font-medium">Motivos de cancelamento</h2>
          <p className="mb-3 text-xs text-neutral-400">
            {cancelledCount} pedido{cancelledCount === 1 ? "" : "s"} cancelado{cancelledCount === 1 ? "" : "s"} nesse
            período — veja e edite os motivos em Configurações → Formulário de cancelamento.
          </p>
          {cancellationReasonStats.length === 0 ? (
            <p className="text-sm text-neutral-500">Nenhum motivo registado nesse período.</p>
          ) : (
            <ol className="space-y-2">
              {cancellationReasonStats.map((r, i) => (
                <li key={r.label} className="flex items-center justify-between text-sm">
                  <span>
                    {i + 1}. {r.label}
                  </span>
                  <span className="font-medium">{r.count}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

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
