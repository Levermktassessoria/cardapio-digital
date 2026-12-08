import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkStaffOrderAccess } from "@/lib/session";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const cancelItemsSchema = z.object({
  itemIds: z.array(z.string().min(1)).min(1).max(50),
  reasonLabels: z.array(z.string().min(1)).max(20).default([]),
  note: z.string().max(500).optional(),
  cancelledBy: z.enum(["CUSTOMER", "RESTAURANT"]),
});

// Cancela um ou mais pratos específicos de um pedido (mantendo o resto) —
// só enquanto o pedido ainda está "RECEIVED" (nada começou a ser preparado).
// Se sobrar só pratos já cancelados, o pedido inteiro vira CANCELLED também.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!(await checkStaffOrderAccess())) {
    return NextResponse.json({ error: "Você não tem permissão pra essa ação." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = cancelItemsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const order = await prisma.order.findUnique({
    where: { id: params.id },
    include: { items: true },
  });
  if (!order) {
    return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });
  }
  if (order.status !== "RECEIVED") {
    return NextResponse.json(
      { error: "Esse pedido já começou a ser preparado e não pode mais ser cancelado." },
      { status: 400 }
    );
  }

  const { itemIds, reasonLabels, note, cancelledBy } = parsed.data;
  const targets = order.items.filter((i) => itemIds.includes(i.id) && i.status !== "CANCELLED");
  if (targets.length === 0) {
    return NextResponse.json({ error: "Nenhum prato válido pra cancelar." }, { status: 400 });
  }

  const remainingActive = order.items.filter(
    (i) => !targets.some((t) => t.id === i.id) && i.status !== "CANCELLED"
  );
  const orderFullyCancelled = remainingActive.length === 0;

  await prisma.$transaction([
    prisma.orderItem.updateMany({
      where: { id: { in: targets.map((t) => t.id) } },
      data: { status: "CANCELLED" },
    }),
    ...(orderFullyCancelled
      ? [prisma.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } })]
      : []),
    prisma.cancellationRecord.create({
      data: {
        restaurantId: order.restaurantId,
        orderId: order.id,
        scope: "ITEM",
        itemNames: targets.map((t) => t.nameSnapshot),
        cancelledBy,
        reasonLabels,
        note: note?.trim() || null,
      },
    }),
  ]);

  const updatedOrder = await prisma.order.findUnique({
    where: { id: order.id },
    include: { items: true, table: true },
  });

  return NextResponse.json({ order: updatedOrder }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
