import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { tableOrderStatus } from "@/lib/order-analytics";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { FloorPlanCanvas } from "./FloorPlanCanvas";

export default async function MesasPage({
  searchParams,
}: {
  searchParams: { filtro?: string };
}) {
  const { filtro } = searchParams;
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="as mesas" />;
  await requireFeaturePage("mesas");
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
        shape: true,
        callWaiterAt: true,
        requestBillAt: true,
        sessionStatus: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.order.findMany({
      // orderType: "DINE_IN" — pedido de takeaway não tem mesa, não participa
      // da cor da planta (tableId dele é sempre nulo)
      where: { restaurantId, orderType: "DINE_IN", status: { notIn: ["DELIVERED", "CANCELLED"] } },
      select: { id: true, tableId: true, status: true },
    }),
  ]);

  const statusesByTable = new Map<string, string[]>();
  const pendingRodizioByTable = new Map<string, string>();
  for (const o of activeOrders) {
    if (!o.tableId) continue;
    if (o.status === "AWAITING_RODIZIO_APPROVAL") {
      pendingRodizioByTable.set(o.tableId, o.id);
      continue;
    }
    if (o.status === "PENDING_CONFIRMATION") continue;
    const list = statusesByTable.get(o.tableId) ?? [];
    list.push(o.status);
    statusesByTable.set(o.tableId, list);
  }

  const initialTables = tables.map((t) => ({
    id: t.id,
    code: t.code,
    label: t.label,
    floorAreaId: t.floorAreaId,
    posX: t.posX,
    posY: t.posY,
    shape: t.shape as "ROUND" | "SQUARE",
    callWaiterAt: t.callWaiterAt ? t.callWaiterAt.toISOString() : null,
    requestBillAt: t.requestBillAt ? t.requestBillAt.toISOString() : null,
    sessionStatus: t.sessionStatus as "LIVRE" | "PENDENTE" | "ABERTA",
    orderStatus: tableOrderStatus(
      t.sessionStatus as "LIVRE" | "PENDENTE" | "ABERTA",
      statusesByTable.get(t.id) ?? []
    ),
    pendingRodizioOrderId: pendingRodizioByTable.get(t.id) ?? null,
  }));

  return (
    <FloorPlanCanvas
      restaurantId={restaurantId}
      initialAreas={areas}
      initialTables={initialTables}
      initialFilter={filtro}
    />
  );
}
