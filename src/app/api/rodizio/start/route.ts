import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isRestaurantUsable } from "@/lib/restaurant-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const startSchema = z.object({
  tableCode: z.string().min(1),
  menuId: z.string().min(1),
  peopleCount: z.number().int().min(1).max(50),
});

// Cliente aperta "Dar início ao Rodízio" de dentro do cardápio de peças —
// cria o pedido do produto de entrada (quantidade = número de pessoas)
// diretamente, sem passar pelo carrinho compartilhado, já esperando
// aprovação do balcão. Espelha POST /api/tables/[tableCode]/session/request
// (mesmo padrão: público, idempotente) — a aprovação em si (aceitar/
// recusar) já existe e não muda, ver src/lib/actions/rodizio-orders.ts.
export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = startSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { tableCode, menuId, peopleCount } = parsed.data;

  const table = await prisma.table.findUnique({
    where: { code: tableCode },
    include: { restaurant: { select: { isActive: true, client: { select: { isActive: true } } } } },
  });
  if (!table) {
    return NextResponse.json({ error: "Mesa não encontrada" }, { status: 404 });
  }
  if (!isRestaurantUsable(table.restaurant)) {
    return NextResponse.json({ error: "Restaurante indisponível" }, { status: 403 });
  }
  if (!table.isStaffOrderTable && table.sessionStatus !== "ABERTA") {
    return NextResponse.json({ error: "Essa mesa ainda não foi liberada pelo restaurante" }, { status: 403 });
  }

  if (table.activeRodizioMenuId === menuId) {
    return NextResponse.json({ error: "Esse rodízio já está liberado pra essa mesa." }, { status: 400 });
  }

  // Idempotente: se já tem um pedido esperando aprovação (desse ou de outro
  // nível), não cria outro — o cliente pode ter tocado duas vezes.
  const existingPending = await prisma.order.findFirst({
    where: { tableId: table.id, status: "AWAITING_RODIZIO_APPROVAL" },
  });
  if (existingPending) {
    return NextResponse.json({ ok: true, orderId: existingPending.id });
  }

  const menu = await prisma.menu.findFirst({ where: { id: menuId, restaurantId: table.restaurantId, kind: "RODIZIO" } });
  if (!menu) {
    return NextResponse.json({ error: "Nível de rodízio não encontrado" }, { status: 404 });
  }

  const entryItem = await prisma.menuItem.findFirst({
    where: { rodizioTierMenuId: menuId },
    include: { environment: true },
  });
  if (!entryItem) {
    return NextResponse.json({ error: "Esse nível ainda não tem um produto de entrada configurado." }, { status: 400 });
  }

  const order = await prisma.order.create({
    data: {
      tableId: table.id,
      restaurantId: table.restaurantId,
      destination: "KITCHEN",
      status: "AWAITING_RODIZIO_APPROVAL",
      totalCents: entryItem.priceCents * peopleCount,
      items: {
        create: {
          menuItemId: entryItem.id,
          quantity: peopleCount,
          nameSnapshot: entryItem.name,
          priceCentsSnapshot: entryItem.priceCents,
          prepTimeMinutesSnapshot: entryItem.prepTimeMinutes,
          environmentIdSnapshot: entryItem.environment.id,
          environmentNameSnapshot: entryItem.environment.name,
        },
      },
    },
  });

  return NextResponse.json({ ok: true, orderId: order.id });
}
