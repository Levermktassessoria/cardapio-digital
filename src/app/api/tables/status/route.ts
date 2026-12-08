import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Polled pela planta de mesas (admin) a cada poucos segundos — status ao
// vivo de cada mesa (pedido em aberto, chamando empregado, pedindo conta).
// Separado de /api/tables/calls (usado pelo KdsBoard) de propósito, pra não
// arriscar mudar o formato de uma rota que a cozinha/balcão já dependem.
export async function GET(req: NextRequest) {
  const restaurantId = req.nextUrl.searchParams.get("restaurantId");
  if (!restaurantId) {
    return NextResponse.json({ error: "restaurantId é obrigatório" }, { status: 400 });
  }

  const [tables, activeOrders] = await Promise.all([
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
    }),
    prisma.order.findMany({
      where: { restaurantId, status: { notIn: ["DELIVERED", "CANCELLED"] } },
      select: { tableId: true },
      distinct: ["tableId"],
    }),
  ]);

  const activeTableIds = new Set(activeOrders.map((o) => o.tableId));

  return NextResponse.json({
    tables: tables.map((t) => ({
      id: t.id,
      code: t.code,
      label: t.label,
      floorAreaId: t.floorAreaId,
      posX: t.posX,
      posY: t.posY,
      callWaiterAt: t.callWaiterAt,
      requestBillAt: t.requestBillAt,
      hasActiveOrder: activeTableIds.has(t.id),
    })),
  });
}
