"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";
import { logAudit } from "@/lib/audit";

export async function createCategory(name: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const count = await prisma.menuCategory.count({
    where: { restaurantId: session.user.restaurantId },
  });
  await prisma.menuCategory.create({
    data: { name, order: count, restaurantId: session.user.restaurantId },
  });
  revalidatePath("/admin/cardapio");
}

function parsePrepTime(value: string): number {
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? 15 : Math.max(0, parsed);
}

export async function createMenuItem(data: {
  categoryId: string;
  name: string;
  description: string;
  priceEuros: string;
  prepTimeMinutes: string;
  environmentId: string;
  menuId: string;
}) {
  const session = await requireFeatureAction("cardapio", "edit");
  const category = await prisma.menuCategory.findFirst({
    where: { id: data.categoryId, restaurantId: session.user.restaurantId },
  });
  if (!category) throw new Error("Categoria inválida");

  const environment = await prisma.environment.findFirst({
    where: { id: data.environmentId, restaurantId: session.user.restaurantId },
  });
  if (!environment) throw new Error("Ambiente inválido");

  const menu = await prisma.menu.findFirst({
    where: { id: data.menuId, restaurantId: session.user.restaurantId },
  });
  if (!menu) throw new Error("Cardápio inválido");

  const priceCents = Math.round(parseFloat(data.priceEuros.replace(",", ".")) * 100);
  const prepTimeMinutes = parsePrepTime(data.prepTimeMinutes);
  const count = await prisma.menuItem.count({ where: { categoryId: data.categoryId } });

  // Nasce já pertencendo ao cardápio de onde foi criado (ex.: criar um
  // prato na subpágina "Takeaway" já o deixa visível lá, sem precisar de
  // um segundo passo pra atribuir).
  const item = await prisma.menuItem.create({
    data: {
      name: data.name,
      description: data.description || null,
      priceCents,
      prepTimeMinutes,
      environmentId: environment.id,
      categoryId: data.categoryId,
      restaurantId: session.user.restaurantId,
      order: count,
      menus: { create: { menuId: menu.id } },
    },
  });
  await logAudit({
    actorEmail: session.user.email!,
    actorRole: session.user.role,
    action: "menu.item_create",
    targetType: "Restaurant",
    targetId: session.user.restaurantId,
    details: `${data.name} (${(priceCents / 100).toFixed(2)}€)`,
  });
  revalidatePath("/admin/cardapio");
  return item;
}

export async function toggleItemAvailability(itemId: string, isAvailable: boolean) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.menuItem.updateMany({
    where: { id: itemId, restaurantId: session.user.restaurantId },
    data: { isAvailable },
  });
  revalidatePath("/admin/cardapio");
}

export async function deleteMenuItem(itemId: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const item = await prisma.menuItem.findFirst({
    where: { id: itemId, restaurantId: session.user.restaurantId },
  });
  await prisma.menuItem.deleteMany({
    where: { id: itemId, restaurantId: session.user.restaurantId },
  });
  if (item) {
    await logAudit({
      actorEmail: session.user.email!,
      actorRole: session.user.role,
      action: "menu.item_delete",
      targetType: "Restaurant",
      targetId: session.user.restaurantId,
      details: item.name,
    });
  }
  revalidatePath("/admin/cardapio");
}

export async function setItemFeaturedGroup(itemId: string, featuredGroupId: string | null) {
  const session = await requireFeatureAction("cardapio", "edit");
  if (featuredGroupId) {
    const group = await prisma.featuredGroup.findFirst({
      where: { id: featuredGroupId, restaurantId: session.user.restaurantId },
    });
    if (!group) throw new Error("Grupo de destaque inválido");
  }
  await prisma.menuItem.updateMany({
    where: { id: itemId, restaurantId: session.user.restaurantId },
    data: { featuredGroupId },
  });
  revalidatePath("/admin/cardapio");
}

export async function setItemImage(itemId: string, imageUrl: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.menuItem.updateMany({
    where: { id: itemId, restaurantId: session.user.restaurantId },
    data: { imageUrl },
  });
  revalidatePath("/admin/cardapio");
}

export async function setItemModelGlb(itemId: string, modelGlbUrl: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.menuItem.updateMany({
    where: { id: itemId, restaurantId: session.user.restaurantId },
    data: { modelGlbUrl },
  });
  revalidatePath("/admin/cardapio");
}

export async function setItemModelUsdz(itemId: string, modelUsdzUrl: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.menuItem.updateMany({
    where: { id: itemId, restaurantId: session.user.restaurantId },
    data: { modelUsdzUrl },
  });
  revalidatePath("/admin/cardapio");
}

// Diferente da foto (só "substituir"), o modelo 3D também pode ser removido
// — não dá pra "escolher nada" num <input type=file>, então precisa de um
// jeito de tirar um scan ruim sem precisar subir outro por cima.
export async function clearItemModel(itemId: string, which: "glb" | "usdz") {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.menuItem.updateMany({
    where: { id: itemId, restaurantId: session.user.restaurantId },
    data: which === "glb" ? { modelGlbUrl: null } : { modelUsdzUrl: null },
  });
  revalidatePath("/admin/cardapio");
}

export async function setItemTags(itemId: string, tags: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const normalized = tags
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
    .join(",");
  await prisma.menuItem.updateMany({
    where: { id: itemId, restaurantId: session.user.restaurantId },
    data: { dietaryTags: normalized || null },
  });
  revalidatePath("/admin/cardapio");
}

export async function setItemPrepTime(itemId: string, minutes: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const prepTimeMinutes = parsePrepTime(minutes);
  await prisma.menuItem.updateMany({
    where: { id: itemId, restaurantId: session.user.restaurantId },
    data: { prepTimeMinutes },
  });
  revalidatePath("/admin/cardapio");
}

export async function setItemEnvironment(itemId: string, environmentId: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const environment = await prisma.environment.findFirst({
    where: { id: environmentId, restaurantId: session.user.restaurantId },
  });
  if (!environment) throw new Error("Ambiente inválido");
  await prisma.menuItem.updateMany({
    where: { id: itemId, restaurantId: session.user.restaurantId },
    data: { environmentId: environment.id },
  });
  revalidatePath("/admin/cardapio");
}

export async function setItemBasics(
  itemId: string,
  data: { name: string; description: string; priceEuros: string }
) {
  const session = await requireFeatureAction("cardapio", "edit");
  const priceCents = Math.round(parseFloat(data.priceEuros.replace(",", ".")) * 100);
  await prisma.menuItem.updateMany({
    where: { id: itemId, restaurantId: session.user.restaurantId },
    data: {
      name: data.name.trim(),
      description: data.description.trim() || null,
      priceCents: Number.isNaN(priceCents) ? undefined : priceCents,
    },
  });
  revalidatePath("/admin/cardapio");
}

export async function setItemDiscount(
  itemId: string,
  discount: { discountType: "PERCENT" | "FIXED"; discountValue: string } | null
) {
  const session = await requireFeatureAction("cardapio", "edit");
  if (!discount) {
    await prisma.menuItem.updateMany({
      where: { id: itemId, restaurantId: session.user.restaurantId },
      data: { discountType: null, discountValue: null },
    });
    revalidatePath("/admin/cardapio");
    return;
  }

  const raw = parseFloat(discount.discountValue.replace(",", "."));
  const value = Number.isNaN(raw)
    ? 0
    : discount.discountType === "PERCENT"
      ? Math.max(0, Math.min(100, Math.round(raw)))
      : Math.max(0, Math.round(raw * 100));

  await prisma.menuItem.updateMany({
    where: { id: itemId, restaurantId: session.user.restaurantId },
    data: { discountType: discount.discountType, discountValue: value },
  });
  revalidatePath("/admin/cardapio");
}

export async function setCategorySchedule(categoryId: string, startTime: string, endTime: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const hasWindow = startTime.trim().length > 0 && endTime.trim().length > 0;
  await prisma.menuCategory.updateMany({
    where: { id: categoryId, restaurantId: session.user.restaurantId },
    data: {
      startTime: hasWindow ? startTime : null,
      endTime: hasWindow ? endTime : null,
    },
  });
  revalidatePath("/admin/cardapio");
}

// Troca a posição da categoria com a vizinha imediatamente acima/abaixo (na
// ordem atual) — essa ordem é o critério de desempate quando duas categorias
// têm o mesmo horário ativo ao mesmo tempo (ver sortCategoriesBySchedule).
export async function moveCategory(categoryId: string, direction: "up" | "down") {
  const session = await requireFeatureAction("cardapio", "edit");
  const categories = await prisma.menuCategory.findMany({
    where: { restaurantId: session.user.restaurantId },
    orderBy: { order: "asc" },
    select: { id: true, order: true },
  });
  const index = categories.findIndex((c) => c.id === categoryId);
  if (index === -1) return;
  const neighborIndex = direction === "up" ? index - 1 : index + 1;
  if (neighborIndex < 0 || neighborIndex >= categories.length) return;

  const current = categories[index];
  const neighbor = categories[neighborIndex];
  await prisma.$transaction([
    prisma.menuCategory.update({ where: { id: current.id }, data: { order: neighbor.order } }),
    prisma.menuCategory.update({ where: { id: neighbor.id }, data: { order: current.order } }),
  ]);
  revalidatePath("/admin/cardapio");
}

export async function updateCategory(categoryId: string, name: string, description: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.menuCategory.updateMany({
    where: { id: categoryId, restaurantId: session.user.restaurantId },
    data: {
      name: name.trim(),
      description: description.trim() || null,
    },
  });
  revalidatePath("/admin/cardapio");
}

export async function deleteCategory(categoryId: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const category = await prisma.menuCategory.findFirst({
    where: { id: categoryId, restaurantId: session.user.restaurantId },
    include: { _count: { select: { items: true } } },
  });
  if (!category) return;
  await prisma.menuCategory.deleteMany({
    where: { id: categoryId, restaurantId: session.user.restaurantId },
  });
  await logAudit({
    actorEmail: session.user.email!,
    actorRole: session.user.role,
    action: "menu.category_delete",
    targetType: "Restaurant",
    targetId: session.user.restaurantId,
    details: `${category.name} (${category._count.items} prato(s) junto)`,
  });
  revalidatePath("/admin/cardapio");
}

