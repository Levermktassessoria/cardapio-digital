"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";

function revalidateCardapio() {
  revalidatePath("/admin/cardapio");
}

export async function listMenuTags() {
  const session = await requireFeatureAction("cardapio", "edit");
  return prisma.menuTag.findMany({
    where: { restaurantId: session.user.restaurantId },
    orderBy: { order: "asc" },
  });
}

export async function listMenuTagsForItem(menuItemId: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const [tags, links] = await Promise.all([
    prisma.menuTag.findMany({
      where: { restaurantId: session.user.restaurantId },
      orderBy: { order: "asc" },
    }),
    prisma.menuItemTag.findMany({ where: { menuItemId }, select: { tagId: true } }),
  ]);
  const attachedIds = new Set(links.map((l) => l.tagId));
  return tags.map((t) => ({ ...t, attached: attachedIds.has(t.id) }));
}

export async function createMenuTag(name: string, description: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  if (name.trim().length < 2) throw new Error("Nome inválido");
  const count = await prisma.menuTag.count({ where: { restaurantId: session.user.restaurantId } });
  const tag = await prisma.menuTag.create({
    data: {
      restaurantId: session.user.restaurantId,
      name: name.trim(),
      description: description.trim() || null,
      order: count,
    },
  });
  revalidateCardapio();
  return tag.id;
}

export async function updateMenuTag(tagId: string, name: string, description: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.menuTag.updateMany({
    where: { id: tagId, restaurantId: session.user.restaurantId },
    data: { name: name.trim(), description: description.trim() || null },
  });
  revalidateCardapio();
}

export async function deleteMenuTag(tagId: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.menuTag.deleteMany({
    where: { id: tagId, restaurantId: session.user.restaurantId },
  });
  revalidateCardapio();
}

export async function setItemTag(menuItemId: string, tagId: string, attach: boolean) {
  const session = await requireFeatureAction("cardapio", "edit");
  const [item, tag] = await Promise.all([
    prisma.menuItem.findFirst({ where: { id: menuItemId, restaurantId: session.user.restaurantId } }),
    prisma.menuTag.findFirst({ where: { id: tagId, restaurantId: session.user.restaurantId } }),
  ]);
  if (!item || !tag) throw new Error("Inválido");

  if (attach) {
    await prisma.menuItemTag.upsert({
      where: { menuItemId_tagId: { menuItemId, tagId } },
      create: { menuItemId, tagId },
      update: {},
    });
  } else {
    await prisma.menuItemTag.deleteMany({ where: { menuItemId, tagId } });
  }
  revalidateCardapio();
}
