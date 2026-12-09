"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";

function revalidateAll() {
  revalidatePath("/admin/cardapio");
  revalidatePath("/r/[slug]/m/[tableCode]", "page");
}

export async function createFeaturedGroup(name: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  const count = await prisma.featuredGroup.count({
    where: { restaurantId: session.user.restaurantId },
  });
  await prisma.featuredGroup.create({
    data: { name, order: count, restaurantId: session.user.restaurantId },
  });
  revalidateAll();
}

export async function updateFeaturedGroup(
  groupId: string,
  data: { name: string; description: string; startTime: string; endTime: string }
) {
  const session = await requireFeatureAction("cardapio", "edit");
  const hasWindow = data.startTime.trim().length > 0 && data.endTime.trim().length > 0;
  await prisma.featuredGroup.updateMany({
    where: { id: groupId, restaurantId: session.user.restaurantId },
    data: {
      name: data.name.trim(),
      description: data.description.trim() || null,
      startTime: hasWindow ? data.startTime : null,
      endTime: hasWindow ? data.endTime : null,
    },
  });
  revalidateAll();
}

// Excluir o grupo NÃO apaga os pratos — eles só deixam de estar em
// destaque (featuredGroupId volta a nulo via onDelete: SetNull) e
// continuam normais na categoria de verdade deles.
export async function deleteFeaturedGroup(groupId: string) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.featuredGroup.deleteMany({
    where: { id: groupId, restaurantId: session.user.restaurantId },
  });
  revalidateAll();
}

// Mesmo mecanismo de moveCategory — essa ordem é o desempate quando dois
// grupos de destaque estão ativos ao mesmo tempo.
export async function moveFeaturedGroup(groupId: string, direction: "up" | "down") {
  const session = await requireFeatureAction("cardapio", "edit");
  const groups = await prisma.featuredGroup.findMany({
    where: { restaurantId: session.user.restaurantId },
    orderBy: { order: "asc" },
    select: { id: true, order: true },
  });
  const index = groups.findIndex((g) => g.id === groupId);
  if (index === -1) return;
  const neighborIndex = direction === "up" ? index - 1 : index + 1;
  if (neighborIndex < 0 || neighborIndex >= groups.length) return;

  const current = groups[index];
  const neighbor = groups[neighborIndex];
  await prisma.$transaction([
    prisma.featuredGroup.update({ where: { id: current.id }, data: { order: neighbor.order } }),
    prisma.featuredGroup.update({ where: { id: neighbor.id }, data: { order: current.order } }),
  ]);
  revalidateAll();
}
