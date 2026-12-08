import { prisma } from "@/lib/prisma";
import { getRestaurantFilter } from "@/lib/session";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { FloorPlanCanvas } from "./FloorPlanCanvas";

export default async function MesasPage() {
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="as mesas" />;
  const { restaurantId } = ctx;

  const [areas, tables, activeOrders] = await Promise.all([
    prisma.floorArea.findMany({
      where: { restaurantId },
      orderBy: { order: "asc" },
      select: { id: true, name: true },
    }),
    prisma.table.findMany({
      where: { restaurantId, isStaffOrderTable: false },
      select: {
        id: true,
        code: true,
        label: true,
        floorAreaId: true,
        posX: true,
        posY: true,
        callWaiterAt: true,
        requestBillAt: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.order.findMany({
      where: { restaurantId, status: { notIn: ["DELIVERED", "CANCELLED"] } },
      select: { tableId: true },
      distinct: ["tableId"],
    }),
  ]);

  const activeTableIds = new Set(activeOrders.map((o) => o.tableId));

  const initialTables = tables.map((t) => ({
    id: t.id,
    code: t.code,
    label: t.label,
    floorAreaId: t.floorAreaId,
    posX: t.posX,
    posY: t.posY,
    callWaiterAt: t.callWaiterAt ? t.callWaiterAt.toISOString() : null,
    requestBillAt: t.requestBillAt ? t.requestBillAt.toISOString() : null,
    hasActiveOrder: activeTableIds.has(t.id),
  }));

  return (
    <FloorPlanCanvas restaurantId={restaurantId} initialAreas={areas} initialTables={initialTables} />
  );
}
