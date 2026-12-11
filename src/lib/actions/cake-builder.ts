"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";

function revalidateCardapio() {
  revalidatePath("/admin/cardapio");
}

// Liga/desliga o construtor de Bolos personalizados pro restaurante inteiro
// — a confirmação de aviso fica no ConfirmDialog do lado do cliente, aqui
// só grava a escolha já confirmada. DIFERENTE de updateRodizioEnabled: este
// toggle também é checado no cardápio público (hard gate — ver
// buildMenuViewCategories), não só esconde a criação no admin.
export async function updateCakeBuilderEnabled(enabled: boolean) {
  const session = await requireFeatureAction("cardapio", "edit");
  await prisma.restaurant.update({
    where: { id: session.user.restaurantId },
    data: { cakeBuilderEnabled: enabled },
  });
  revalidateCardapio();
}

// Marca/desmarca uma categoria como A categoria de Bolos personalizados —
// só existe uma por restaurante, então ligar numa categoria desliga
// automaticamente de qualquer outra (nunca precisa o admin desligar a
// antiga manualmente antes).
export async function setCategoryCakeSettings(
  categoryId: string,
  data: { isCakeCategory: boolean; minAdvanceNoticeHours: string }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireFeatureAction("cardapio", "edit");
  const category = await prisma.menuCategory.findFirst({
    where: { id: categoryId, restaurantId: session.user.restaurantId },
  });
  if (!category) return { ok: false, error: "Categoria inválida" };

  const hours = parseFloat(data.minAdvanceNoticeHours.replace(",", "."));
  const minAdvanceNoticeMinutes =
    data.isCakeCategory && !Number.isNaN(hours) && hours > 0 ? Math.round(hours * 60) : null;

  await prisma.$transaction(async (tx) => {
    if (data.isCakeCategory) {
      await tx.menuCategory.updateMany({
        where: { restaurantId: session.user.restaurantId, isCakeCategory: true, id: { not: categoryId } },
        data: { isCakeCategory: false },
      });
    }
    await tx.menuCategory.update({
      where: { id: categoryId },
      data: { isCakeCategory: data.isCakeCategory, minAdvanceNoticeMinutes },
    });
  });

  revalidateCardapio();
  return { ok: true };
}

// Marca um produto pra abrir o construtor visual (CakeBuilderPreview) em
// vez do modal normal — só permitido dentro da categoria de Bolos
// personalizados, pra nunca sobrar num produto comum sem sentido.
export async function setItemCakeBuilder(
  menuItemId: string,
  isCakeBuilder: boolean
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireFeatureAction("cardapio", "edit");
  const item = await prisma.menuItem.findFirst({
    where: { id: menuItemId, restaurantId: session.user.restaurantId },
    include: { category: { select: { isCakeCategory: true } } },
  });
  if (!item) return { ok: false, error: "Produto inválido" };
  if (isCakeBuilder && !item.category.isCakeCategory) {
    return { ok: false, error: "Esse produto precisa estar na categoria de Bolos personalizados." };
  }

  await prisma.menuItem.update({ where: { id: menuItemId }, data: { isCakeBuilder } });
  revalidateCardapio();
  return { ok: true };
}
