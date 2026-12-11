"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";

// Mesmo mecanismo de takeaway-orders.ts (AWAITING_TAKEAWAY_APPROVAL), só que
// pra pedido do produto de entrada de um nível de Rodízio Japonês — e, ao
// aceitar, também libera Table.activeRodizioMenuId (diferente do takeaway,
// que não tem mesa nenhuma pra liberar).
async function findOwnRodizioOrder(session: { user: { restaurantId: string } }, orderId: string) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, restaurantId: session.user.restaurantId, status: "AWAITING_RODIZIO_APPROVAL" },
    include: { items: { include: { menuItem: { select: { rodizioTierMenuId: true } } } } },
  });
  if (!order || !order.tableId) return null;
  return order;
}

export async function acceptRodizioOrder(orderId: string) {
  const session = await requireFeatureAction("mesas", "edit");
  const order = await findOwnRodizioOrder(session, orderId);
  if (!order) {
    return { ok: false as const, error: "Esse pedido não está mais aguardando aprovação." };
  }

  // O item de entrada é o que tem menuItem.rodizioTierMenuId preenchido —
  // o resto do pedido (se veio junto no mesmo carrinho) é só prato normal.
  const tierMenuId = order.items.find((i) => i.menuItem?.rodizioTierMenuId)?.menuItem?.rodizioTierMenuId;
  if (!tierMenuId) {
    return { ok: false as const, error: "Não achei o nível de rodízio desse pedido." };
  }

  await prisma.$transaction([
    prisma.order.update({ where: { id: order.id }, data: { status: "RECEIVED" } }),
    prisma.table.update({ where: { id: order.tableId! }, data: { activeRodizioMenuId: tierMenuId } }),
  ]);
  revalidatePath("/admin/mesas");
  return { ok: true as const };
}

export async function declineRodizioOrder(orderId: string) {
  const session = await requireFeatureAction("mesas", "edit");
  const order = await findOwnRodizioOrder(session, orderId);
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
        reasonLabels: ["Pedido de rodízio recusado"],
        note: null,
      },
    }),
  ]);
  revalidatePath("/admin/mesas");
  return { ok: true as const };
}
