"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";

function parsePriceEuros(value: string): number {
  const parsed = parseFloat(value.replace(",", "."));
  return Number.isNaN(parsed) ? 0 : Math.max(0, Math.round(parsed * 100));
}

// Lista todos os grupos de modificador do restaurante, com as opções e
// quais pratos cada grupo já está ligado — usada na página de Cardápio
// (gestão geral, pra poder vincular por categoria inteira ou por prato).
export async function listModifierGroups() {
  const session = await requireFeatureAction("cardapio", "edit");
  const groups = await prisma.modifierGroup.findMany({
    where: { restaurantId: session.user.restaurantId },
    orderBy: { order: "asc" },
    include: {
      options: { orderBy: { order: "asc" } },
      menuItems: { select: { menuItemId: true } },
      _count: { select: { menuItems: true } },
    },
  });
  return groups.map((g) => ({ ...g, attachedItemIds: g.menuItems.map((l) => l.menuItemId) }));
}

// Categorias + pratos do restaurante — usada no painel central de
// modificadores pra vincular um grupo numa categoria inteira ou num prato
// específico, sem precisar abrir cada produto um por um.
export async function listCategoriesWithItems() {
  const session = await requireFeatureAction("cardapio", "edit");
  return prisma.menuCategory.findMany({
    where: { restaurantId: session.user.restaurantId },
    orderBy: { order: "asc" },
    include: {
      items: { orderBy: { order: "asc" }, select: { id: true, name: true } },
    },
  });
}

// Vincula/desvincula um grupo a TODOS os pratos que estão hoje numa
// categoria — atalho pra não precisar entrar prato por prato.
export async function setCategoryModifierGroup(categoryId: string, groupId: string, attach: boolean) {
  const session = await requireFeatureAction("cardapio", "edit");
  const [category, group] = await Promise.all([
    prisma.menuCategory.findFirst({
      where: { id: categoryId, restaurantId: session.user.restaurantId },
      include: { items: { select: { id: true } } },
    }),
    prisma.modifierGroup.findFirst({ where: { id: groupId, restaurantId: session.user.restaurantId } }),
  ]);
  if (!category || !group) throw new Error("Inválido");

  if (attach) {
    await prisma.menuItemModifierGroup.createMany({
      data: category.items.map((item) => ({ menuItemId: item.id, groupId })),
      skipDuplicates: true,
    });
  } else {
    await prisma.menuItemModifierGroup.deleteMany({
      where: { groupId, menuItemId: { in: category.items.map((i) => i.id) } },
    });
  }
  revalidatePath("/admin/cardapio");
}

// Mesma lista, mas já marcando quais grupos estão ligados a UM produto
// específico — usada no painel "Adicionar modificador" dentro do produto.
export async function listModifierGroupsForItem(menuItemId: string) {
  const session = await requireFeatureAction("cardapio", "edit");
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
  const session = await requireFeatureAction("cardapio", "edit");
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
  data: {
    name: string;
    isRequired: boolean;
    allowMultiple: boolean;
    pricingMode: "ADDITIVE" | "ABSOLUTE";
    // "MASSA" | "RECHEIO" | "ANDARES" | "TAMANHO" | "SABOR" | null — só
    // tem sentido num grupo ligado a um produto de Bolos personalizados
    // (ver CakeBuilderScreen); null em qualquer grupo normal.
    cakeDimension?: string | null;
  }
) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.modifierGroup.updateMany({
    where: { id: groupId, restaurantId: session.user.restaurantId },
    data: {
      name: data.name.trim(),
      isRequired: data.isRequired,
      allowMultiple: data.allowMultiple,
      pricingMode: data.pricingMode,
      cakeDimension: data.cakeDimension ?? null,
    },
  });
  revalidatePath("/admin/cardapio");
}

export async function deleteModifierGroup(groupId: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.modifierGroup.deleteMany({
    where: { id: groupId, restaurantId: session.user.restaurantId },
  });
  revalidatePath("/admin/cardapio");
}

export async function createModifierOption(
  groupId: string,
  name: string,
  priceEuros: string,
  cakeVisual?: { colorHex?: string | null; imageUrl?: string | null; tierCount?: number | null }
) {
  const session = await requireFeatureAction("cardapio", "edit");
  const group = await prisma.modifierGroup.findFirst({
    where: { id: groupId, restaurantId: session.user.restaurantId },
  });
  if (!group) throw new Error("Grupo inválido");
  if (name.trim().length < 1) throw new Error("Nome inválido");

  const count = await prisma.modifierOption.count({ where: { groupId } });
  await prisma.modifierOption.create({
    data: {
      groupId,
      name: name.trim(),
      priceCents: parsePriceEuros(priceEuros),
      order: count,
      colorHex: cakeVisual?.colorHex ?? null,
      imageUrl: cakeVisual?.imageUrl ?? null,
      tierCount: cakeVisual?.tierCount ?? null,
    },
  });
  revalidatePath("/admin/cardapio");
}

export async function updateModifierOption(
  optionId: string,
  data: {
    name: string;
    priceEuros: string;
    isAvailable: boolean;
    colorHex?: string | null;
    imageUrl?: string | null;
    tierCount?: number | null;
  }
) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.modifierOption.updateMany({
    where: { id: optionId, group: { restaurantId: session.user.restaurantId } },
    data: {
      name: data.name.trim(),
      priceCents: parsePriceEuros(data.priceEuros),
      isAvailable: data.isAvailable,
      colorHex: data.colorHex ?? null,
      imageUrl: data.imageUrl ?? null,
      tierCount: data.tierCount ?? null,
    },
  });
  revalidatePath("/admin/cardapio");
}

export async function deleteModifierOption(optionId: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.modifierOption.deleteMany({
    where: { id: optionId, group: { restaurantId: session.user.restaurantId } },
  });
  revalidatePath("/admin/cardapio");
}

export async function setItemModifierGroup(menuItemId: string, groupId: string, attach: boolean) {
  const session = await requireFeatureAction("cardapio", "edit");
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
