"use server";

import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeatureAction } from "@/lib/session";
import { parseDateRangeParams, dateKeysInRange, getLocalDateParts } from "@/lib/order-analytics";

// Mesmas funções usadas pelo render inicial do Dashboard (page.tsx) E pelos
// cards com seletor de data próprio (OverridableCard) — nunca duas versões
// da mesma lógica. Resolve o escopo de restaurante pela SESSÃO sempre
// (nunca recebe restaurantId do cliente), mesmo padrão de
// `getRestaurantFilter()` já usado no resto do admin; só exige permissão
// de "ver dashboard" quando há um restaurante selecionado — super admin em
// visão agregada (nenhum restaurante escolhido) já é sempre permitido,
// igual o `page.tsx` de hoje.
async function resolveScope() {
  const { restaurantId } = await getRestaurantFilter();
  if (restaurantId) await requireFeatureAction("dashboard", "view");
  const restaurant = restaurantId ? await prisma.restaurant.findUnique({ where: { id: restaurantId } }) : null;
  return {
    restaurantId,
    scope: restaurantId ? { restaurantId } : {},
    timezone: restaurant?.timezone ?? "Europe/Lisbon",
  };
}

export type RevenueByDayPoint = { label: string; value: number };

export async function getRevenueByDay(fromStr: string, toStr: string): Promise<RevenueByDayPoint[]> {
  const { scope, timezone } = await resolveScope();
  const { fromDate, toDate } = parseDateRangeParams(fromStr, toStr);

  const orders = await prisma.order.findMany({
    where: { ...scope, createdAt: { gte: fromDate, lte: toDate } },
    select: { totalCents: true, status: true, createdAt: true },
  });

  const totalsByDay = new Map<string, number>();
  for (const dateKey of dateKeysInRange(fromStr, toStr)) totalsByDay.set(dateKey, 0);
  for (const order of orders) {
    if (order.status === "CANCELLED") continue;
    const { dateKey } = getLocalDateParts(timezone, order.createdAt);
    totalsByDay.set(dateKey, (totalsByDay.get(dateKey) ?? 0) + order.totalCents);
  }

  return Array.from(totalsByDay.entries()).map(([dateKey, cents]) => {
    const [, m, d] = dateKey.split("-");
    return { label: `${d}/${m}`, value: cents };
  });
}

export type SalesDay = {
  dateKey: string;
  dayLabel: string;
  weekdayShort: string;
  total: number;
  hours: { hour: number; qty: number; dishes: { name: string; qty: number }[] }[];
};

export async function getSalesByDayHour(fromStr: string, toStr: string): Promise<SalesDay[]> {
  const { scope, timezone } = await resolveScope();
  const { fromDate, toDate } = parseDateRangeParams(fromStr, toStr);

  const orderItemsWithOrder = await prisma.orderItem.findMany({
    where: { order: { ...scope, createdAt: { gte: fromDate, lte: toDate }, status: { not: "CANCELLED" } } },
    select: { menuItemId: true, nameSnapshot: true, quantity: true, order: { select: { createdAt: true } } },
  });

  type DishQty = { name: string; qty: number };
  const dishMapsByDayHour = new Map<string, Map<string, DishQty>>();
  const dayTotals = new Map<string, number>();
  const hourTotalsByDay = new Map<string, number[]>();

  for (const dateKey of dateKeysInRange(fromStr, toStr)) {
    hourTotalsByDay.set(dateKey, Array(24).fill(0));
    dayTotals.set(dateKey, 0);
  }

  for (const item of orderItemsWithOrder) {
    const { dateKey, hour } = getLocalDateParts(timezone, item.order.createdAt);
    const dishKey = item.menuItemId ?? item.nameSnapshot;
    const hourTotals = hourTotalsByDay.get(dateKey);
    if (!hourTotals) continue;
    hourTotals[hour] += item.quantity;
    dayTotals.set(dateKey, (dayTotals.get(dateKey) ?? 0) + item.quantity);
    const dhKey = `${dateKey}:${hour}`;
    if (!dishMapsByDayHour.has(dhKey)) dishMapsByDayHour.set(dhKey, new Map());
    const dhMap = dishMapsByDayHour.get(dhKey)!;
    const entry = dhMap.get(dishKey) ?? { name: item.nameSnapshot, qty: 0 };
    entry.qty += item.quantity;
    dhMap.set(dishKey, entry);
  }

  const WEEKDAY_SHORT_BY_IDX = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  return Array.from(hourTotalsByDay.entries()).map(([dateKey, hourQtys]) => {
    const [y, m, d] = dateKey.split("-").map(Number);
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
}

export type TopSoldItem = { id: string; name: string; category: string | null; qty: number };

export async function getTopSold(
  fromStr: string,
  toStr: string,
  orderType?: "DINE_IN" | "TAKEAWAY"
): Promise<TopSoldItem[]> {
  const { scope } = await resolveScope();
  const { fromDate, toDate } = parseDateRangeParams(fromStr, toStr);

  const [soldByItem, menuItems] = await Promise.all([
    prisma.orderItem.groupBy({
      by: ["menuItemId", "nameSnapshot"],
      where: { order: { ...scope, ...(orderType ? { orderType } : {}), createdAt: { gte: fromDate, lte: toDate } } },
      _sum: { quantity: true },
    }),
    prisma.menuItem.findMany({ where: { ...scope }, select: { id: true, category: { select: { name: true } } } }),
  ]);

  const categoryById = new Map(menuItems.map((m) => [m.id, m.category?.name ?? null]));

  return [...soldByItem]
    .sort((a, b) => (b._sum.quantity ?? 0) - (a._sum.quantity ?? 0))
    .slice(0, 5)
    .map((s) => ({
      id: s.menuItemId ?? s.nameSnapshot,
      name: s.nameSnapshot,
      category: s.menuItemId ? categoryById.get(s.menuItemId) ?? null : null,
      qty: s._sum.quantity ?? 0,
    }));
}

export type TopViewedItem = {
  id: string;
  name: string;
  category: string | null;
  views: number;
  sold: number;
  conversion: number;
};

export async function getTopViewed(
  fromStr: string,
  toStr: string,
  channel?: "TAKEAWAY"
): Promise<TopViewedItem[]> {
  const { scope } = await resolveScope();
  const { fromDate, toDate } = parseDateRangeParams(fromStr, toStr);

  const [viewsByItem, soldByItem, menuItems] = await Promise.all([
    prisma.menuItemViewEvent.groupBy({
      by: ["menuItemId"],
      where: { menuItem: { ...scope }, ...(channel ? { channel } : {}), viewedAt: { gte: fromDate, lte: toDate } },
      _count: { _all: true },
    }),
    prisma.orderItem.groupBy({
      by: ["menuItemId"],
      where: {
        order: { ...scope, ...(channel === "TAKEAWAY" ? { orderType: "TAKEAWAY" } : {}), createdAt: { gte: fromDate, lte: toDate } },
      },
      _sum: { quantity: true },
    }),
    prisma.menuItem.findMany({ where: { ...scope }, select: { id: true, name: true, category: { select: { name: true } } } }),
  ]);

  const nameById = new Map(menuItems.map((m) => [m.id, m.name]));
  const categoryById = new Map(menuItems.map((m) => [m.id, m.category?.name ?? null]));
  const soldById = new Map(soldByItem.map((s) => [s.menuItemId, s._sum.quantity ?? 0]));

  return [...viewsByItem]
    .sort((a, b) => b._count._all - a._count._all)
    .slice(0, 5)
    .map((v) => {
      const views = v._count._all;
      const sold = soldById.get(v.menuItemId) ?? 0;
      return {
        id: v.menuItemId,
        name: nameById.get(v.menuItemId) ?? "—",
        category: categoryById.get(v.menuItemId) ?? null,
        views,
        sold,
        conversion: views > 0 ? (sold / views) * 100 : 0,
      };
    });
}

export async function getHourTotals(
  fromStr: string,
  toStr: string,
  orderType?: "DINE_IN" | "TAKEAWAY"
): Promise<number[]> {
  const { scope, timezone } = await resolveScope();
  const { fromDate, toDate } = parseDateRangeParams(fromStr, toStr);

  const orders = await prisma.order.findMany({
    where: {
      ...scope,
      ...(orderType ? { orderType } : {}),
      status: { not: "CANCELLED" },
      createdAt: { gte: fromDate, lte: toDate },
    },
    select: { createdAt: true },
  });

  const hourTotals = Array(24).fill(0) as number[];
  for (const order of orders) {
    const { hour } = getLocalDateParts(timezone, order.createdAt);
    hourTotals[hour] += 1;
  }
  return hourTotals;
}

// Versões fixas em "TAKEAWAY" — os cards com seletor de data próprio
// passam a função em si como prop pro Client Component (OverridableCard),
// então precisam de uma referência de server action já com esse argumento
// certo, não uma arrow function criada na hora (mais simples e sem
// ambiguidade sobre o que cruza a fronteira servidor/cliente).
export async function getTopSoldTakeaway(fromStr: string, toStr: string): Promise<TopSoldItem[]> {
  return getTopSold(fromStr, toStr, "TAKEAWAY");
}

export async function getTakeawayHourTotals(fromStr: string, toStr: string): Promise<number[]> {
  return getHourTotals(fromStr, toStr, "TAKEAWAY");
}
