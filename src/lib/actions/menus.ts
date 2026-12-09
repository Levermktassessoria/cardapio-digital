"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";

function revalidateCardapio() {
  revalidatePath("/admin/cardapio");
}

export async function listMenus() {
  const session = await requireFeatureAction("cardapio", "view");
  return prisma.menu.findMany({
    where: { restaurantId: session.user.restaurantId },
    orderBy: { order: "asc" },
  });
}

export async function listMenusForItem(menuItemId: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const [menus, links] = await Promise.all([
    prisma.menu.findMany({
      where: { restaurantId: session.user.restaurantId },
      orderBy: { order: "asc" },
    }),
    prisma.menuItemMenu.findMany({ where: { menuItemId }, select: { menuId: true } }),
  ]);
  const attachedIds = new Set(links.map((l) => l.menuId));
  return menus.map((m) => ({ ...m, attached: attachedIds.has(m.id) }));
}

export async function setItemMenu(menuItemId: string, menuId: string, attach: boolean) {
  const session = await requireFeatureAction("cardapio", "edit");
  const [item, menu] = await Promise.all([
    prisma.menuItem.findFirst({ where: { id: menuItemId, restaurantId: session.user.restaurantId } }),
    prisma.menu.findFirst({ where: { id: menuId, restaurantId: session.user.restaurantId } }),
  ]);
  if (!item || !menu) throw new Error("Inválido");

  if (attach) {
    await prisma.menuItemMenu.upsert({
      where: { menuId_menuItemId: { menuId, menuItemId } },
      create: { menuId, menuItemId },
      update: {},
    });
  } else {
    await prisma.menuItemMenu.deleteMany({ where: { menuId, menuItemId } });
  }
  revalidateCardapio();
}

export async function createMenu(name: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  if (name.trim().length < 2) throw new Error("Nome inválido");
  const count = await prisma.menu.count({ where: { restaurantId: session.user.restaurantId } });
  const menu = await prisma.menu.create({
    data: { restaurantId: session.user.restaurantId, name: name.trim(), kind: "CUSTOM", order: count },
  });
  revalidateCardapio();
  return menu.id;
}

// Cardápio "de sistema" (Salão/Takeaway) nunca pode ser apagado — só os
// criados livremente pelo dono (kind "CUSTOM"). Produto que também está em
// outro cardápio nunca é apagado, só perde o vínculo com este; só é apagado
// de verdade o produto que ficou SEM NENHUM cardápio por causa desta remoção
// (ou seja, só estava neste).
export async function deleteMenu(menuId: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const menu = await prisma.menu.findFirst({ where: { id: menuId, restaurantId: session.user.restaurantId } });
  if (!menu) throw new Error("Cardápio não encontrado.");
  if (menu.kind !== "CUSTOM") throw new Error("Esse cardápio não pode ser apagado.");

  await prisma.$transaction(async (tx) => {
    const links = await tx.menuItemMenu.findMany({ where: { menuId }, select: { menuItemId: true } });
    const linkedItemIds = links.map((l) => l.menuItemId);

    await tx.menuItemMenu.deleteMany({ where: { menuId } });

    if (linkedItemIds.length > 0) {
      const stillLinked = await tx.menuItemMenu.findMany({
        where: { menuItemId: { in: linkedItemIds } },
        select: { menuItemId: true },
      });
      const stillLinkedSet = new Set(stillLinked.map((l) => l.menuItemId));
      const orphanIds = linkedItemIds.filter((id) => !stillLinkedSet.has(id));
      if (orphanIds.length > 0) {
        await tx.menuItem.deleteMany({ where: { id: { in: orphanIds } } });
      }
    }

    await tx.menu.delete({ where: { id: menuId } });
  });
  revalidateCardapio();
}
