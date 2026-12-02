"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRestaurantSession } from "@/lib/session";

function parsePriceEuros(value: string): number {
  const parsed = parseFloat(value.replace(",", "."));
  return Number.isNaN(parsed) ? 0 : Math.max(0, Math.round(parsed * 100));
}

// Lista todos os grupos de modificador do restaurante, com as opções e
// quantos pratos cada grupo já está ligado — usada tanto na página de
// Cardápio (gestão geral) quanto dentro do editor de um produto.
export async function listModifierGroups() {
  const session = await requireRestaurantSession();
  return prisma.modifierGroup.findMany({
    where: { restaurantId: session.user.restaurantId },
    orderBy: { order: "asc" },
    include: {
      options: { orderBy: { order: "asc" } },
      _count: { select: { menuItems: true } },
    },
  });
}

// Mesma lista, mas já marcando quais grupos estão ligados a UM produto
// específico — usada no painel "Adicionar modificador" dentro do produto.
export async function listModifierGroupsForItem(menuItemId: string) {
  const session = await requireRestaurantSession();
  const [groups, links] = await Promise.all([
    prisma.modifierGroup.findMany({
      where: { restaurantId: session.user.restaurantId },
      orderBy: { order: "asc" },
      include: { options: { orderBy: { order: "asc" } } },
    }),
    prisma.menuItemModifierGroup.findMany({
      where: { menuItemId, menuItem: { restaurantId: session.user.restaurantId } },
      select: { groupId: true },
    }),
  ]);
  const attachedIds = new Set(links.map((l) => l.groupId));
  return groups.map((g) => ({ ...g, attached: attachedIds.has(g.id) }));
}

export async function createModifierGroup(name: string) {
  const session = await requireRestaurantSession();
  if (name.trim().length < 2) throw new Error("Nome inválido");
  const count = await prisma.modifierGroup.count({ where: { restaurantId: session.user.restaurantId } });
  const group = await prisma.modifierGroup.create({
    data: { name: name.trim(), restaurantId: session.user.restaurantId, order: count },
  });
  revalidatePath("/admin/cardapio");
  return group.id;
}

export async function updateModifierGroup(
  groupId: string,
  data: { name: string; isRequired: boolean; allowMultiple: boolean }
) {
  const session = await requireRestaurantSession();
  await prisma.modifierGroup.updateMany({
    where: { id: groupId, restaurantId: session.user.restaurantId },
    data: { name: data.name.trim(), isRequired: data.isRequired, allowMultiple: data.allowMultiple },
  });
  revalidatePath("/admin/cardapio");
}

export async function deleteModifierGroup(groupId: string) {
  const session = await requireRestaurantSession();
  await prisma.modifierGroup.deleteMany({
    where: { id: groupId, restaurantId: session.user.restaurantId },
  });
  revalidatePath("/admin/cardapio");
}

export async function createModifierOption(groupId: string, name: string, priceEuros: string) {
  const session = await requireRestaurantSession();
  const group = await prisma.modifierGroup.findFirst({
    where: { id: groupId, restaurantId: session.user.restaurantId },
  });
  if (!group) throw new Error("Grupo inválido");
  if (name.trim().length < 1) throw new Error("Nome inválido");

  const count = await prisma.modifierOption.count({ where: { groupId } });
  await prisma.modifierOption.create({
    data: { groupId, name: name.trim(), priceCents: parsePriceEuros(priceEuros), order: count },
  });
  revalidatePath("/admin/cardapio");
}

export async function updateModifierOption(
  optionId: string,
  data: { name: string; priceEuros: string; isAvailable: boolean }
) {
  const session = await requireRestaurantSession();
  await prisma.modifierOption.updateMany({
    where: { id: optionId, group: { restaurantId: session.user.restaurantId } },
    data: {
      name: data.name.trim(),
      priceCents: parsePriceEuros(data.priceEuros),
      isAvailable: data.isAvailable,
    },
  });
  revalidatePath("/admin/cardapio");
}

export async function deleteModifierOption(optionId: string) {
  const session = await requireRestaurantSession();
  await prisma.modifierOption.deleteMany({
    where: { id: optionId, group: { restaurantId: session.user.restaurantId } },
  });
  revalidatePath("/admin/cardapio");
}

export async function setItemModifierGroup(menuItemId: string, groupId: string, attach: boolean) {
  const session = await requireRestaurantSession();
  const [menuItem, group] = await Promise.all([
    prisma.menuItem.findFirst({ where: { id: menuItemId, restaurantId: session.user.restaurantId } }),
    prisma.modifierGroup.findFirst({ where: { id: groupId, restaurantId: session.user.restaurantId } }),
  ]);
  if (!menuItem || !group) throw new Error("Inválido");

  if (attach) {
    await prisma.menuItemModifierGroup.upsert({
      where: { menuItemId_groupId: { menuItemId, groupId } },
      create: { menuItemId, groupId },
      update: {},
    });
  } else {
    await prisma.menuItemModifierGroup.deleteMany({ where: { menuItemId, groupId } });
  }
  revalidatePath("/admin/cardapio");
}
