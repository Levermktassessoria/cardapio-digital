"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";

// Mesma lógica de "cancelar pedido inteiro" de src/app/api/orders/[id]/cancel —
// reimplementada aqui como server action (em vez de chamar a própria rota
// por fetch) porque essa tela já é autenticada e gira em cima de
// requireFeatureAction("encomendas", ...), diferente daquela rota pública
// (sem login, usada pelo cliente final e pela tela de cozinha/balcão).
async function findOwnTakeawayOrder(session: { user: { restaurantId: string } }, orderId: string) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, restaurantId: session.user.restaurantId, orderType: "TAKEAWAY" },
  });
  if (!order) return null;
  if (order.status !== "AWAITING_TAKEAWAY_APPROVAL") return null;
  return order;
}

export async function acceptTakeawayOrder(orderId: string) {
  const session = await requireFeatureAction("encomendas", "edit");
  const order = await findOwnTakeawayOrder(session, orderId);
  if (!order) {
    return { ok: false as const, error: "Esse pedido não está mais aguardando aprovação." };
  }

  await prisma.order.update({ where: { id: order.id }, data: { status: "RECEIVED" } });
  revalidatePath("/admin/encomendas");
  return { ok: true as const };
}

export async function declineTakeawayOrder(orderId: string) {
  const session = await requireFeatureAction("encomendas", "edit");
  const order = await findOwnTakeawayOrder(session, orderId);
  if (!order) {
    return { ok: false as const, error: "Esse pedido não está mais aguardando aprovação." };
  }

  await prisma.$transaction([
    prisma.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } }),
    prisma.orderItem.updateMany({ where: { orderId: order.id }, data: { status: "CANCELLED" } }),
    prisma.cancellationRecord.create({
      data: {
        restaurantId: order.restaurantId,
        orderId: order.id,
        scope: "ORDER",
        cancelledBy: "RESTAURANT",
        reasonLabels: ["Pedido de takeaway recusado"],
        note: null,
      },
    }),
  ]);
  revalidatePath("/admin/encomendas");
  return { ok: true as const };
}
