"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireFeatureAction } from "@/lib/session";

export async function createPromotion(data: {
  title: string;
  description: string;
  discountType: "PERCENT" | "FIXED_AMOUNT";
  discountValue: string;
  badgeColor: string;
  menuItemIds: string[];
  // de qual cardápio os produtos foram escolhidos — só informativo (não
  // resolve os itens de novo depois, ver comentário no schema)
  menuId: string | null;
}) {
  const session = await requireFeatureAction("promocoes", "edit");
  if (data.menuItemIds.length === 0) throw new Error("Selecione pelo menos um item");

  const value =
    data.discountType === "PERCENT"
      ? parseInt(data.discountValue, 10)
      : Math.round(parseFloat(data.discountValue.replace(",", ".")) * 100);

  await prisma.promotion.create({
    data: {
      title: data.title,
      description: data.description || null,
      discountType: data.discountType,
      discountValue: value,
      badgeColor: data.badgeColor || null,
      restaurantId: session.user.restaurantId,
      menuId: data.menuId,
      items: { create: data.menuItemIds.map((id) => ({ menuItemId: id })) },
    },
  });
  revalidatePath("/admin/promocoes");
}

export async function updatePromotion(
  promotionId: string,
  data: { title: string; description: string; badgeColor: string }
) {
  const session = await requireFeatureAction("promocoes", "edit");
  await prisma.promotion.updateMany({
    where: { id: promotionId, restaurantId: session.user.restaurantId },
    data: {
      title: data.title.trim(),
      description: data.description.trim() || null,
      badgeColor: data.badgeColor || null,
    },
  });
  revalidatePath("/admin/promocoes");
}

export async function togglePromotion(promotionId: string, isActive: boolean) {
  const session = await requireFeatureAction("promocoes", "edit");
  await prisma.promotion.updateMany({
    where: { id: promotionId, restaurantId: session.user.restaurantId },
    data: { isActive },
  });
  revalidatePath("/admin/promocoes");
}

export async function deletePromotion(promotionId: string) {
  const session = await requireFeatureAction("promocoes", "edit");
  await prisma.promotion.deleteMany({
    where: { id: promotionId, restaurantId: session.user.restaurantId },
  });
  revalidatePath("/admin/promocoes");
}
