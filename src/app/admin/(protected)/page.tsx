import { ClipboardList, Wallet, Clock, XCircle, Timer, Eye, TrendingDown, Ban } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { formatCents } from "@/lib/money";
import { parseDateRangeParams, isOrderLate, getLocalDateParts, WEEKDAY_ORDER_MON_FIRST } from "@/lib/order-analytics";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { getCancellationReasonStats } from "@/lib/actions/cancellation-reasons";
import {
  getRevenueByDay,
  getSalesByDayHour,
  getTopSold,
  getTopSoldTakeaway,
  getTopViewed,
  getTakeawayHourTotals,
} from "@/lib/actions/dashboard";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { CategoryTag } from "@/components/ui/CategoryTag";
import { Table, TableHeaderRow, TableHeaderCell, TableRow, TableCell } from "@/components/ui/Table";
import { RevenueByDayCard } from "@/components/dashboard/RevenueByDayCard";
import { SalesByDayHourCard } from "@/components/dashboard/SalesByDayHourCard";
import { TopSoldCard } from "@/components/dashboard/TopSoldCard";
import { TopViewedCard } from "@/components/dashboard/TopViewedCard";
import { HourTotalsCard } from "@/components/dashboard/HourTotalsCard";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: { from?: string; to?: string };
}) {
  const { restaurantId } = await getRestaurantFilter();
  if (restaurantId) await requireFeaturePage("dashboard", "/admin/conta");
  const restaurant = restaurantId ? await prisma.restaurant.findUnique({ where: { id: restaurantId } }) : null;
  const timezone = restaurant?.timezone ?? "Europe/Lisbon";
  const scope = restaurantId ? { restaurantId } : {};
  const { fromStr, toStr, fromDate, toDate } = parseDateRangeParams(searchParams.from, searchParams.to);

  const [
    ordersInRange,
    soldByItem,
    menuItems,
    orderItemsWithOrder,
    revenueByDay,
    salesDays,
    topSold,
    topViewed,
  ] = await Promise.all([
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
    prisma.menuItem.findMany({
      where: { ...scope },
      select: { id: true, name: true, category: { select: { name: true } } },
    }),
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
    getRevenueByDay(fromStr, toStr),
    getSalesByDayHour(fromStr, toStr),
    getTopSold(fromStr, toStr),
    getTopViewed(fromStr, toStr),
  ]);

  const cancellationReasonStats = restaurantId
    ? await getCancellationReasonStats(restaurantId, fromDate, toDate)
    : [];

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

  const leastSold = menuItems
    .map((item) => ({ id: item.id, name: item.name, category: item.category?.name ?? null, sold: soldById.get(item.id) ?? 0 }))
    .sort((a, b) => a.sold - b.sold)
    .slice(0, 5);

  // card "prato mais vendido por dia da semana" — padrão recorrente (todas
  // as segundas somadas, todas as terças somadas...), diferente dos
  // gráficos por dia real do calendário (esses já vêm prontos de
  // getSalesByDayHour, acima).
  type DishQty = { name: string; qty: number };
  const dishMapsByWeekday = new Map<string, Map<string, DishQty>>();
  for (const item of orderItemsWithOrder) {
    const { weekdayEn } = getLocalDateParts(timezone, item.order.createdAt);
    const dishKey = item.menuItemId ?? item.nameSnapshot;
    if (!dishMapsByWeekday.has(weekdayEn)) dishMapsByWeekday.set(weekdayEn, new Map());
    const wMap = dishMapsByWeekday.get(weekdayEn)!;
    const wEntry = wMap.get(dishKey) ?? { name: item.nameSnapshot, qty: 0 };
    wEntry.qty += item.quantity;
    wMap.set(dishKey, wEntry);
  }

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

  // ---------------------------------------------------------------------
  // Takeaway — mesmas métricas, só que separadas por canal (orderType),
  // igual o salão já tinha, só que o salão nunca distinguiu takeaway antes.
  // ---------------------------------------------------------------------
  const takeawayScope = { ...scope, orderType: "TAKEAWAY" as const };
  const [twOrders, twSoldByItem, twTopSold, twHourTotals, twTopViewed] = await Promise.all([
    prisma.order.findMany({
      where: { ...takeawayScope, createdAt: { gte: fromDate, lte: toDate } },
      select: { status: true, totalCents: true, createdAt: true },
    }),
    prisma.orderItem.groupBy({
      by: ["menuItemId", "nameSnapshot"],
      where: { order: { ...takeawayScope, createdAt: { gte: fromDate, lte: toDate } } },
      _sum: { quantity: true },
    }),
    getTopSoldTakeaway(fromStr, toStr),
    getTakeawayHourTotals(fromStr, toStr),
    getTopViewed(fromStr, toStr, "TAKEAWAY"),
  ]);
  const twCancellationReasonStats = restaurantId
    ? await getCancellationReasonStats(restaurantId, fromDate, toDate, "TAKEAWAY")
    : [];

  const twSoldById = new Map(twSoldByItem.map((s) => [s.menuItemId, s._sum.quantity ?? 0]));
  const twValidOrders = twOrders.filter((o) => o.status !== "CANCELLED");
  const twCancelledCount = twOrders.length - twValidOrders.length;
  const twCancelRate = twOrders.length > 0 ? (twCancelledCount / twOrders.length) * 100 : 0;
  const twRevenueCents = twValidOrders.reduce((sum, o) => sum + o.totalCents, 0);

  const twLeastSold = menuItems
    .map((item) => ({ id: item.id, name: item.name, category: item.category?.name ?? null, sold: twSoldById.get(item.id) ?? 0 }))
    .sort((a, b) => a.sold - b.sold)
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {!restaurantId && (
        <p className="rounded-xl border border-dashed border-border bg-surface px-4 py-2 text-sm text-text-muted">
          Visão agregada de todos os clientes — busque um cliente no topo pra ver só o dele.
        </p>
      )}
      <DateRangeFilter />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Pedidos no período" value={totalOrders} icon={ClipboardList} iconColor="blue" />
        <StatCard label="Faturação no período" value={formatCents(revenueCents)} icon={Wallet} iconColor="green" />
        <StatCard label="Taxa de atraso" value={`${lateRate.toFixed(0)}%`} icon={Clock} iconColor="orange" />
        <StatCard label="Taxa de cancelamento" value={`${cancelRate.toFixed(0)}%`} icon={XCircle} iconColor="purple" />
        <StatCard
          label="Tempo médio de preparo"
          value={avgPrepMinutes !== null ? `${avgPrepMinutes.toFixed(0)} min` : "—"}
          icon={Timer}
          iconColor="blue"
        />
      </div>

      <RevenueByDayCard
        key={`revenue-by-day-${fromStr}-${toStr}`}
        defaultFrom={fromStr}
        defaultTo={toStr}
        fetchAction={getRevenueByDay}
        initialData={revenueByDay}
      />

      <SalesByDayHourCard
        key={`sales-by-day-hour-${fromStr}-${toStr}`}
        defaultFrom={fromStr}
        defaultTo={toStr}
        fetchAction={getSalesByDayHour}
        initialData={salesDays}
      />

      <Card>
        <h2 className="font-medium text-text">Mais vendidos por dia da semana</h2>
        <p className="mb-3 text-xs text-text-muted">
          Top 3 de cada dia, somando todas as ocorrências desse dia no período
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {topDishesByWeekday.map(({ weekdayEn, top3 }) => (
            <div key={weekdayEn} className="rounded-lg border border-border p-3">
              <p className="mb-2 text-sm font-medium text-text">{WEEKDAY_LABEL[weekdayEn]}</p>
              {top3.length === 0 ? (
                <p className="text-xs text-text-muted">Sem pedidos</p>
              ) : (
                <ol className="space-y-1">
                  {top3.map((dish, i) => (
                    <li key={`${weekdayEn}-${dish.name}-${i}`} className="flex items-center justify-between text-xs">
                      <span className="truncate pr-2 text-text">
                        {i + 1}. {dish.name}
                      </span>
                      <span className="shrink-0 font-medium text-text-muted">{dish.qty}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </div>
      </Card>

      <TopSoldCard
        key={`top-sold-${fromStr}-${toStr}`}
        title="Pratos mais vendidos"
        emptyMessage="Sem pedidos nesse período."
        defaultFrom={fromStr}
        defaultTo={toStr}
        fetchAction={getTopSold}
        initialData={topSold}
      />

      {cancelledCount > 0 && (
        <Card>
          <h2 className="mb-1 font-medium text-text">Motivos de cancelamento</h2>
          <p className="mb-3 text-xs text-text-muted">
            {cancelledCount} pedido{cancelledCount === 1 ? "" : "s"} cancelado{cancelledCount === 1 ? "" : "s"} nesse
            período — veja e edite os motivos em Configurações → Formulário de cancelamento.
          </p>
          {cancellationReasonStats.length === 0 ? (
            <p className="text-sm text-text-muted">Nenhum motivo registado nesse período.</p>
          ) : (
            <ol className="space-y-2">
              {cancellationReasonStats.map((r, i) => (
                <li key={r.label} className="flex items-center justify-between text-sm text-text">
                  <span>
                    {i + 1}. {r.label}
                  </span>
                  <span className="font-medium">{r.count}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <TopViewedCard
          key={`top-viewed-${fromStr}-${toStr}`}
          defaultFrom={fromStr}
          defaultTo={toStr}
          fetchAction={getTopViewed}
          initialData={topViewed}
        />

        <Card>
          <h2 className="mb-3 font-medium text-text">Menos pedidos</h2>
          <p className="mb-2 text-xs text-text-muted">Candidatos a destacar, trocar foto ou tirar do cardápio</p>
          <ol className="space-y-2">
            {leastSold.map((item, i) => (
              <li key={item.id} className="flex items-center justify-between text-sm text-text">
                <span>
                  {i + 1}. {item.name}
                  {item.category && <CategoryTag>{item.category}</CategoryTag>}
                </span>
                <span className="shrink-0 font-medium">{item.sold} vendidos</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <Card>
        <h2 className="font-medium text-text">Pontualidade por prato</h2>
        <p className="mb-3 text-xs text-text-muted">
          Dos pedidos já concluídos com esse prato, quantos saíram dentro do tempo de preparo
          configurado — contado a partir de quando a cozinha/balcão iniciou o preparo dele
        </p>
        {punctualityRows.length === 0 && (
          <p className="text-sm text-text-muted">Ainda sem pratos concluídos nesse período.</p>
        )}
        {punctualityRows.length > 0 && (
          <Table>
            <thead>
              <TableHeaderRow>
                <TableHeaderCell>Prato</TableHeaderCell>
                <TableHeaderCell>Pratos concluídos</TableHeaderCell>
                <TableHeaderCell>No prazo</TableHeaderCell>
              </TableHeaderRow>
            </thead>
            <tbody>
              {punctualityRows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.name}</TableCell>
                  <TableCell>{row.total}</TableCell>
                  <TableCell>
                    <span className={row.rate < 70 ? "font-semibold text-danger" : ""}>{row.rate.toFixed(0)}%</span>
                  </TableCell>
                </TableRow>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {/* ----------------------------------------------------------------
          Takeaway — tudo que já existia acima, só que separado por canal.
          ---------------------------------------------------------------- */}
      <div className="pt-2">
        <h2 className="text-lg font-bold text-text">Takeaway</h2>
        <p className="text-xs text-text-muted">Mesmo período acima, olhando só pros pedidos pra levar.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Pedidos takeaway" value={twValidOrders.length} icon={ClipboardList} iconColor="blue" />
        <StatCard label="Faturação takeaway" value={formatCents(twRevenueCents)} icon={Wallet} iconColor="green" />
        <StatCard label="Taxa de cancelamento" value={`${twCancelRate.toFixed(0)}%`} icon={Ban} iconColor="purple" />
        <StatCard
          label="Mais visto (conversão)"
          value={twTopViewed[0] ? `${twTopViewed[0].conversion.toFixed(0)}%` : "—"}
          icon={Eye}
          iconColor="orange"
        />
      </div>

      <HourTotalsCard
        key={`tw-hour-totals-${fromStr}-${toStr}`}
        defaultFrom={fromStr}
        defaultTo={toStr}
        fetchAction={getTakeawayHourTotals}
        initialData={twHourTotals}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <TopSoldCard
          key={`tw-top-sold-${fromStr}-${toStr}`}
          title="Mais pedidos no takeaway"
          emptyMessage="Sem pedidos de takeaway nesse período."
          defaultFrom={fromStr}
          defaultTo={toStr}
          fetchAction={getTopSoldTakeaway}
          initialData={twTopSold}
        />

        <Card>
          <div className="mb-2 flex items-center gap-1.5">
            <TrendingDown size={14} className="text-text-muted" />
            <h2 className="font-medium text-text">Menos pedidos no takeaway</h2>
          </div>
          <ol className="space-y-2">
            {twLeastSold.map((item, i) => (
              <li key={item.id} className="flex items-center justify-between text-sm text-text">
                <span>
                  {i + 1}. {item.name}
                  {item.category && <CategoryTag>{item.category}</CategoryTag>}
                </span>
                <span className="shrink-0 font-medium">{item.sold} vendidos</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 font-medium text-text">Mais vistos no takeaway</h2>
        {twTopViewed.length === 0 && (
          <p className="text-sm text-text-muted">
            Sem visualizações de takeaway nesse período — aparece conforme os clientes abrem o cardápio de levar.
          </p>
        )}
        {twTopViewed.length > 0 && (
          <Table>
            <thead>
              <TableHeaderRow>
                <TableHeaderCell>Prato</TableHeaderCell>
                <TableHeaderCell>Vistos</TableHeaderCell>
                <TableHeaderCell>Pedidos</TableHeaderCell>
                <TableHeaderCell>Conversão</TableHeaderCell>
              </TableHeaderRow>
            </thead>
            <tbody>
              {twTopViewed.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    {item.name}
                    {item.category && <CategoryTag>{item.category}</CategoryTag>}
                  </TableCell>
                  <TableCell>{item.views}</TableCell>
                  <TableCell>{item.sold}</TableCell>
                  <TableCell>{item.conversion.toFixed(0)}%</TableCell>
                </TableRow>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {twCancelledCount > 0 && (
        <Card>
          <h2 className="mb-1 font-medium text-text">Motivos de cancelamento (takeaway)</h2>
          <p className="mb-3 text-xs text-text-muted">
            {twCancelledCount} pedido{twCancelledCount === 1 ? "" : "s"} de takeaway cancelado
            {twCancelledCount === 1 ? "" : "s"} nesse período.
          </p>
          {twCancellationReasonStats.length === 0 ? (
            <p className="text-sm text-text-muted">Nenhum motivo registado nesse período.</p>
          ) : (
            <ol className="space-y-2">
              {twCancellationReasonStats.map((r, i) => (
                <li key={r.label} className="flex items-center justify-between text-sm text-text">
                  <span>
                    {i + 1}. {r.label}
                  </span>
                  <span className="font-medium">{r.count}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}
    </div>
  );
}
