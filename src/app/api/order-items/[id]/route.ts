import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const updateSchema = z.object({
  status: z.enum(["PREPARING", "READY"]),
});

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const current = await prisma.orderItem.findUnique({ where: { id: params.id } });
  if (!current) {
    return NextResponse.json({ error: "Prato não encontrado" }, { status: 404 });
  }

  const now = new Date();
  await prisma.orderItem.update({
    where: { id: params.id },
    data: {
      status: parsed.data.status,
      // bebidas (0 min de preparo) podem ir direto pra "pronto" sem passar
      // por "iniciar preparo" — garante que startedAt também fica registado
      ...((parsed.data.status === "PREPARING" || parsed.data.status === "READY") && !current.startedAt
        ? { startedAt: now }
        : {}),
      ...(parsed.data.status === "READY" ? { readyAt: now } : {}),
    },
  });

  // recalcula o status (derivado) do pedido a partir dos pratos dele
  const siblings = await prisma.orderItem.findMany({ where: { orderId: current.orderId } });
  const allReady = siblings.every((i) => i.status === "READY");
  const anyStarted = siblings.some((i) => i.status === "PREPARING" || i.status === "READY");
  const orderStatus = allReady ? "READY" : anyStarted ? "PREPARING" : "RECEIVED";
  const latestReadyAt = allReady
    ? siblings.reduce<Date | null>((max, i) => (i.readyAt && (!max || i.readyAt > max) ? i.readyAt : max), null)
    : null;

  const order = await prisma.order.update({
    where: { id: current.orderId },
    data: { status: orderStatus, readyAt: latestReadyAt },
    include: { items: true, table: true },
  });

  return NextResponse.json(
    { order },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
