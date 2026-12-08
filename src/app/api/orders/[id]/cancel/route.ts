import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkStaffOrderAccess } from "@/lib/session";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const cancelSchema = z.object({
  reasonLabels: z.array(z.string().min(1)).max(20).default([]),
  note: z.string().max(500).optional(),
  // "CUSTOMER" (carrinho/QR code) | "RESTAURANT" (cozinha/balcão) — quem
  // disparou o cancelamento, nenhum dos dois tem login nessas telas
  cancelledBy: z.enum(["CUSTOMER", "RESTAURANT"]),
});

// Cancela o pedido INTEIRO — só é permitido enquanto nada começou a ser
// preparado (status "RECEIVED"). Uma vez a cozinha/balcão iniciar qualquer
// prato, o botão de cancelar nem aparece mais (ver MenuView e KdsBoard).
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!(await checkStaffOrderAccess())) {
    return NextResponse.json({ error: "Você não tem permissão pra essa ação." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = cancelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const order = await prisma.order.findUnique({ where: { id: params.id } });
  if (!order) {
    return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });
  }
  if (!["RECEIVED", "PENDING_CONFIRMATION"].includes(order.status)) {
    return NextResponse.json(
      { error: "Esse pedido já começou a ser preparado e não pode mais ser cancelado." },
      { status: 400 }
    );
  }

  const { reasonLabels, note, cancelledBy } = parsed.data;

  const [updatedOrder] = await prisma.$transaction([
    prisma.order.update({
      where: { id: order.id },
      data: { status: "CANCELLED" },
      include: { items: true, table: true },
    }),
    prisma.orderItem.updateMany({ where: { orderId: order.id }, data: { status: "CANCELLED" } }),
    prisma.cancellationRecord.create({
      data: {
        restaurantId: order.restaurantId,
        orderId: order.id,
        scope: "ORDER",
        cancelledBy,
        reasonLabels,
        note: note?.trim() || null,
      },
    }),
  ]);

  return NextResponse.json({ order: updatedOrder }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
