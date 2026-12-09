"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";
import { logAudit } from "@/lib/audit";

export async function listFloorAreas() {
  const session = await requireFeatureAction("mesas", "edit");
  return prisma.floorArea.findMany({
    where: { restaurantId: session.user.restaurantId },
    orderBy: { order: "asc" },
    include: { _count: { select: { tables: true } } },
  });
}

export type FloorAreaActionResult = { ok: true } | { ok: false; error: string };
export type CreateFloorAreaResult = { ok: true; area: { id: string; name: string } } | { ok: false; error: string };

export async function createFloorArea(name: string): Promise<CreateFloorAreaResult> {
  const session = await requireFeatureAction("mesas", "edit");
  const trimmed = name.trim();
  if (trimmed.length < 2) return { ok: false, error: "Nome inválido." };

  const count = await prisma.floorArea.count({ where: { restaurantId: session.user.restaurantId } });
  const area = await prisma.floorArea.create({
    data: { name: trimmed, order: count, restaurantId: session.user.restaurantId },
  });

  await logAudit({
    actorEmail: session.user.email!,
    actorRole: session.user.role,
    action: "floor_area.create",
    targetType: "FloorArea",
    targetId: area.id,
    details: trimmed,
  });

  revalidatePath("/admin/mesas");
  return { ok: true, area: { id: area.id, name: area.name } };
}

export async function renameFloorArea(areaId: string, name: string): Promise<FloorAreaActionResult> {
  const session = await requireFeatureAction("mesas", "edit");
  const trimmed = name.trim();
  if (trimmed.length < 2) return { ok: false, error: "Nome inválido." };

  const updated = await prisma.floorArea.updateMany({
    where: { id: areaId, restaurantId: session.user.restaurantId },
    data: { name: trimmed },
  });
  if (updated.count === 0) return { ok: false, error: "Área não encontrada." };

  revalidatePath("/admin/mesas");
  return { ok: true };
}

// Apagar uma área nunca apaga mesa/pedido/carrinho — as mesas dela só
// voltam pra "Sem área" (onDelete: SetNull no schema). É só organização
// visual, diferente do Ambiente (Cozinha/Balcão/Bar), que bloqueia remoção
// porque afeta pra onde o pedido vai de verdade.
export async function deleteFloorArea(areaId: string): Promise<FloorAreaActionResult> {
  const session = await requireFeatureAction("mesas", "edit");
  const area = await prisma.floorArea.findFirst({
    where: { id: areaId, restaurantId: session.user.restaurantId },
  });
  if (!area) return { ok: false, error: "Área não encontrada." };

  await prisma.floorArea.delete({ where: { id: areaId } });

  await logAudit({
    actorEmail: session.user.email!,
    actorRole: session.user.role,
    action: "floor_area.delete",
    targetType: "FloorArea",
    targetId: areaId,
    details: area.name,
  });

  revalidatePath("/admin/mesas");
  return { ok: true };
}
