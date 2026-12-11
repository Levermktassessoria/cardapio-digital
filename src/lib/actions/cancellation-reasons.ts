"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";
import { logAudit } from "@/lib/audit";

const DEFAULT_REASONS = ["Demorou muito", "Não gostei do atendimento", "Pedido errado", "Não quero mais"];

function revalidateCancellationPaths() {
  revalidatePath("/admin/configuracoes/motivos-cancelamento");
}

// Formulário que aparece pro cliente (e pro restaurante) na hora de
// cancelar — pergunta principal + motivos de múltipla escolha. Na primeira
// visita à página, semeia motivos padrão (o dono edita/apaga à vontade).
export async function getCancellationForm() {
  const session = await requireFeatureAction("configuracoes", "view");
  const [restaurant, reasons] = await Promise.all([
    prisma.restaurant.findUnique({
      where: { id: session.user.restaurantId },
      select: { cancellationFormTitle: true },
    }),
    prisma.cancellationReason.findMany({
      where: { restaurantId: session.user.restaurantId },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  if (reasons.length === 0) {
    await prisma.cancellationReason.createMany({
      data: DEFAULT_REASONS.map((label) => ({ restaurantId: session.user.restaurantId, label })),
    });
    const seeded = await prisma.cancellationReason.findMany({
      where: { restaurantId: session.user.restaurantId },
      orderBy: { createdAt: "asc" },
    });
    return { title: restaurant?.cancellationFormTitle ?? null, reasons: seeded };
  }

  return { title: restaurant?.cancellationFormTitle ?? null, reasons };
}

export async function updateCancellationFormTitle(title: string) {
  const session = await requireFeatureAction("configuracoes", "edit");
  await prisma.restaurant.update({
    where: { id: session.user.restaurantId },
    data: { cancellationFormTitle: title.trim() || null },
  });
  await logAudit({
    actorEmail: session.user.email!,
    actorRole: session.user.role,
    action: "cancellation_form.update_title",
    targetType: "Restaurant",
    targetId: session.user.restaurantId,
  });
  revalidateCancellationPaths();
}

export async function addCancellationReason(label: string) {
  const session = await requireFeatureAction("configuracoes", "edit");
  const trimmed = label.trim();
  if (!trimmed) return;
  const reason = await prisma.cancellationReason.create({
    data: { restaurantId: session.user.restaurantId, label: trimmed },
  });
  await logAudit({
    actorEmail: session.user.email!,
    actorRole: session.user.role,
    action: "cancellation_reason.create",
    targetType: "CancellationReason",
    targetId: reason.id,
    details: trimmed,
  });
  revalidateCancellationPaths();
}

export async function updateCancellationReason(id: string, label: string) {
  const session = await requireFeatureAction("configuracoes", "edit");
  const trimmed = label.trim();
  if (!trimmed) return;
  await prisma.cancellationReason.updateMany({
    where: { id, restaurantId: session.user.restaurantId },
    data: { label: trimmed },
  });
  await logAudit({
    actorEmail: session.user.email!,
    actorRole: session.user.role,
    action: "cancellation_reason.update",
    targetType: "CancellationReason",
    targetId: id,
    details: trimmed,
  });
  revalidateCancellationPaths();
}

export async function deleteCancellationReason(id: string) {
  const session = await requireFeatureAction("configuracoes", "edit");
  await prisma.cancellationReason.deleteMany({
    where: { id, restaurantId: session.user.restaurantId },
  });
  await logAudit({
    actorEmail: session.user.email!,
    actorRole: session.user.role,
    action: "cancellation_reason.delete",
    targetType: "CancellationReason",
    targetId: id,
  });
  revalidateCancellationPaths();
}

// Motivos de cancelamento mais comuns no período — alimenta o dashboard,
// pro dono entender por que os clientes/a cozinha estão cancelando.
export async function getCancellationReasonStats(
  restaurantId: string,
  from: Date,
  to: Date,
  orderType?: "DINE_IN" | "TAKEAWAY"
) {
  const records = await prisma.cancellationRecord.findMany({
    where: {
      restaurantId,
      createdAt: { gte: from, lte: to },
      ...(orderType ? { order: { orderType } } : {}),
    },
    select: { reasonLabels: true },
  });
  const counts = new Map<string, number>();
  for (const record of records) {
    for (const label of record.reasonLabels) {
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
}
