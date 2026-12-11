import { ClipboardList, Wallet, Clock, XCircle, Timer, Eye, TrendingDown, Ban } from "lucide-react";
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
import { HourHistogramChart } from "@/components/HourHistogramChart";
import { getCancellationReasonStats } from "@/lib/actions/cancellation-reasons";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { Table, TableHeaderRow, TableHeaderCell, TableRow, TableCell } from "@/components/ui/Table";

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

  // ---------------------------------------------------------------------
  // Takeaway — mesmas métricas, só que separadas por canal (orderType),
  // igual o salão já tinha, só que o salão nunca distinguiu takeaway antes.
  // ---------------------------------------------------------------------
  const takeawayScope = { ...scope, orderType: "TAKEAWAY" as const };
  const [twOrders, twSoldByItem, twViewsByItem] = await Promise.all([
    prisma.order.findMany({
      where: { ...takeawayScope, createdAt: { gte: fromDate, lte: toDate } },
      select: { status: true, totalCents: true, createdAt: true },
    }),
    prisma.orderItem.groupBy({
      by: ["menuItemId", "nameSnapshot"],
      where: { order: { ...takeawayScope, createdAt: { gte: fromDate, lte: toDate } } },
      _sum: { quantity: true },
    }),
    prisma.menuItemViewEvent.groupBy({
      by: ["menuItemId"],
      where: { menuItem: { ...scope }, channel: "TAKEAWAY", viewedAt: { gte: fromDate, lte: toDate } },
      _count: { _all: true },
    }),
  ]);
  const twCancellationReasonStats = restaurantId
    ? await getCancellationReasonStats(restaurantId, fromDate, toDate, "TAKEAWAY")
    : [];

  const twSoldById = new Map(twSoldByItem.map((s) => [s.menuItemId, s._sum.quantity ?? 0]));
  const twValidOrders = twOrders.filter((o) => o.status !== "CANCELLED");
  const twCancelledCount = twOrders.length - twValidOrders.length;
  const twCancelRate = twOrders.length > 0 ? (twCancelledCount / twOrders.length) * 100 : 0;
  const twRevenueCents = twValidOrders.reduce((sum, o) => sum + o.totalCents, 0);

  const twTopSold = [...twSoldByItem].sort((a, b) => (b._sum.quantity ?? 0) - (a._sum.quantity ?? 0)).slice(0, 5);
  const twLeastSold = menuItems
    .map((item) => ({ id: item.id, name: item.name, sold: twSoldById.get(item.id) ?? 0 }))
    .sort((a, b) => a.sold - b.sold)
    .slice(0, 5);

  const twTopViewed = [...twViewsByItem]
    .sort((a, b) => b._count._all - a._count._all)
    .slice(0, 5)
    .map((v) => {
      const views = v._count._all;
      const sold = twSoldById.get(v.menuItemId) ?? 0;
      return {
        id: v.menuItemId,
        name: nameById.get(v.menuItemId) ?? "—",
        views,
        sold,
        conversion: views > 0 ? (sold / views) * 100 : 0,
      };
    });

  const twHourTotals = Array(24).fill(0) as number[];
  for (const order of twValidOrders) {
    const { hour } = getLocalDateParts(timezone, order.createdAt);
    twHourTotals[hour] += 1;
  }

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

      <Card>
        <h2 className="font-medium text-text">Vendas por dia e hora</h2>
        <p className="mb-3 text-xs text-text-muted">
          Um grupo de barras por dia do período, 24h cada — clique numa barra pra ver os pratos daquele horário
        </p>
        {bestDay && bestDay.total > 0 && (
          <p className="mb-3 rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning">
            🏆 {bestDay.weekdayShort}, {bestDay.dayLabel}: dia com mais vendas no período ({bestDay.total}{" "}
            {bestDay.total === 1 ? "item vendido" : "itens vendidos"})
          </p>
        )}
        <SalesCalendarChart days={salesDays} />
      </Card>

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

      <Card>
        <h2 className="mb-3 font-medium text-text">Pratos mais vendidos</h2>
        {topSold.length === 0 && <p className="text-sm text-text-muted">Sem pedidos nesse período.</p>}
        <ol className="space-y-2">
          {topSold.map((item, i) => (
            <li key={`${item.menuItemId}-${item.nameSnapshot}`} className="flex items-center justify-between text-sm text-text">
              <span>
                {i + 1}. {item.nameSnapshot}
              </span>
              <span className="font-medium">{item._sum.quantity} vendidos</span>
            </li>
          ))}
        </ol>
      </Card>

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
        <Card>
          <h2 className="mb-3 font-medium text-text">Mais vistos no cardápio</h2>
          {topViewed.length === 0 && (
            <p className="text-sm text-text-muted">
              Sem visualizações nesse período — aparece conforme os clientes abrem o cardápio.
            </p>
          )}
          {topViewed.length > 0 && (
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
                {topViewed.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{item.name}</TableCell>
                    <TableCell>{item.views}</TableCell>
                    <TableCell>{item.sold}</TableCell>
                    <TableCell>{item.views > 0 ? ((item.sold / item.views) * 100).toFixed(0) : 0}%</TableCell>
                  </TableRow>
                ))}
              </tbody>
            </Table>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 font-medium text-text">Menos pedidos</h2>
          <p className="mb-2 text-xs text-text-muted">Candidatos a destacar, trocar foto ou tirar do cardápio</p>
          <ol className="space-y-2">
            {leastSold.map((item, i) => (
              <li key={item.id} className="flex items-center justify-between text-sm text-text">
                <span>
                  {i + 1}. {item.name}
                </span>
                <span className="font-medium">{item.sold} vendidos</span>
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

      <Card>
        <h2 className="font-medium text-text">Pedidos de takeaway por horário</h2>
        <p className="mb-3 text-xs text-text-muted">Soma de todo o período — em que horas o takeaway mais recebe pedido</p>
        <HourHistogramChart hours={twHourTotals} />
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-medium text-text">Mais pedidos no takeaway</h2>
          {twTopSold.length === 0 && <p className="text-sm text-text-muted">Sem pedidos de takeaway nesse período.</p>}
          <ol className="space-y-2">
            {twTopSold.map((item, i) => (
              <li key={`${item.menuItemId}-${item.nameSnapshot}`} className="flex items-center justify-between text-sm text-text">
                <span>
                  {i + 1}. {item.nameSnapshot}
                </span>
                <span className="font-medium">{item._sum.quantity} vendidos</span>
              </li>
            ))}
          </ol>
        </Card>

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
                </span>
                <span className="font-medium">{item.sold} vendidos</span>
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
                  <TableCell>{item.name}</TableCell>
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
