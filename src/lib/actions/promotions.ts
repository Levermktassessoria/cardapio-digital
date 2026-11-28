"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";

export async function createPromotion(data: {
  title: string;
  description: string;
  discountType: "PERCENT" | "FIXED_AMOUNT";
  discountValue: string;
  menuItemIds: string[];
}) {
  const session = await requireSession();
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
      restaurantId: session.user.restaurantId,
      items: { create: data.menuItemIds.map((id) => ({ menuItemId: id })) },
    },
  });
  revalidatePath("/admin/promocoes");
}

export async function togglePromotion(promotionId: string, isActive: boolean) {
  const session = await requireSession();
  await prisma.promotion.updateMany({
    where: { id: promotionId, restaurantId: session.user.restaurantId },
    data: { isActive },
  });
  revalidatePath("/admin/promocoes");
}

export async function deletePromotion(promotionId: string) {
  const session = await requireSession();
  await prisma.promotion.deleteMany({
    where: { id: promotionId, restaurantId: session.user.restaurantId },
  });
  revalidatePath("/admin/promocoes");
}
