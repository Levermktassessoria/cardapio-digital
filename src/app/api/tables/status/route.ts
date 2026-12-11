import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { tableOrderStatus } from "@/lib/order-analytics";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Polled pela planta de mesas (admin) a cada poucos segundos — status ao
// vivo de cada mesa (pedido em aberto, chamando empregado, pedindo conta,
// sessão). Separado de /api/tables/calls (usado pelo KdsBoard) de
// propósito, pra não arriscar mudar o formato de uma rota que a
// cozinha/balcão já dependem.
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
        shape: true,
        callWaiterAt: true,
        requestBillAt: true,
        sessionStatus: true,
        sessionRequestedAt: true,
      },
    }),
    // sem distinct: uma mesa pode ter mais de um pedido ativo ao mesmo
    // tempo (segunda rodada enquanto a primeira ainda está no forno) — o
    // "pior" status entre eles é que decide a cor da mesa.
    prisma.order.findMany({
      // orderType: "DINE_IN" — pedido de takeaway não tem mesa, não participa
      // da cor da planta (tableId dele é sempre nulo)
      where: { restaurantId, orderType: "DINE_IN", status: { notIn: ["DELIVERED", "CANCELLED"] } },
      select: { id: true, tableId: true, status: true },
    }),
  ]);

  // PENDING_CONFIRMATION e AWAITING_RODIZIO_APPROVAL não contam pra cor — o
  // pedido ainda nem chegou na cozinha de verdade, não é "a pedir" nesse
  // sentido (o segundo também precisa aparecer à parte, pro balcão aceitar).
  const statusesByTable = new Map<string, Set<string>>();
  const pendingRodizioByTable = new Map<string, string>();
  for (const o of activeOrders) {
    if (!o.tableId) continue;
    if (o.status === "AWAITING_RODIZIO_APPROVAL") {
      pendingRodizioByTable.set(o.tableId, o.id);
      continue;
    }
    if (o.status === "PENDING_CONFIRMATION") continue;
    const set = statusesByTable.get(o.tableId) ?? new Set<string>();
    set.add(o.status);
    statusesByTable.set(o.tableId, set);
  }

  function orderStatusFor(tableId: string, sessionStatus: string) {
    const statuses = statusesByTable.get(tableId);
    return tableOrderStatus(sessionStatus as "LIVRE" | "PENDENTE" | "ABERTA", statuses ? Array.from(statuses) : []);
  }

  return NextResponse.json({
    tables: tables.map((t) => ({
      id: t.id,
      code: t.code,
      label: t.label,
      floorAreaId: t.floorAreaId,
      posX: t.posX,
      posY: t.posY,
      shape: t.shape,
      callWaiterAt: t.callWaiterAt,
      requestBillAt: t.requestBillAt,
      sessionStatus: t.sessionStatus,
      sessionRequestedAt: t.sessionRequestedAt,
      orderStatus: orderStatusFor(t.id, t.sessionStatus),
      pendingRodizioOrderId: pendingRodizioByTable.get(t.id) ?? null,
    })),
  });
}
