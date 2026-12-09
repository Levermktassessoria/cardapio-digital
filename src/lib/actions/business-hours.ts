"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";

function revalidateHorariosPath() {
  revalidatePath("/admin/encomendas/horarios");
}

export async function listBusinessHours() {
  const session = await requireFeatureAction("encomendas", "view");
  const [hours, restaurant] = await Promise.all([
    prisma.businessHours.findMany({
      where: { restaurantId: session.user.restaurantId },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    }),
    prisma.restaurant.findUnique({
      where: { id: session.user.restaurantId },
      select: { whatsappNumber: true },
    }),
  ]);
  return { hours, whatsappNumber: restaurant?.whatsappNumber ?? null };
}

export type BusinessHoursInput = { dayOfWeek: number; startTime: string; endTime: string };

const HHMM_RE = /^\d{2}:\d{2}$/;

// Substitui tudo de uma vez (apaga + recria) — mesmo padrão já usado em
// outras telas de configuração simples deste app (ex.: motivos de
// cancelamento), evita ter que diferenciar criar/editar/remover linha a
// linha no cliente.
export async function saveBusinessHours(rows: BusinessHoursInput[]) {
  const session = await requireFeatureAction("encomendas", "edit");

  for (const row of rows) {
    if (row.dayOfWeek < 0 || row.dayOfWeek > 6) {
      return { ok: false as const, error: "Dia da semana inválido." };
    }
    if (!HHMM_RE.test(row.startTime) || !HHMM_RE.test(row.endTime)) {
      return { ok: false as const, error: "Horário inválido." };
    }
    if (row.startTime >= row.endTime) {
      return { ok: false as const, error: "O horário de início precisa ser antes do de fim." };
    }
  }

  await prisma.$transaction([
    prisma.businessHours.deleteMany({ where: { restaurantId: session.user.restaurantId } }),
    prisma.businessHours.createMany({
      data: rows.map((r) => ({ ...r, restaurantId: session.user.restaurantId })),
    }),
  ]);
  revalidateHorariosPath();
  return { ok: true as const };
}

export async function updateWhatsappNumber(whatsappNumber: string) {
  const session = await requireFeatureAction("encomendas", "edit");
  await prisma.restaurant.update({
    where: { id: session.user.restaurantId },
    data: { whatsappNumber: whatsappNumber.trim() || null },
  });
  revalidateHorariosPath();
  return { ok: true as const };
}
