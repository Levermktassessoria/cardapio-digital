import { prisma } from "@/lib/prisma";

export type DiscountInfo = { title: string; discountType: string; discountValue: number };

export async function getActivePromotionDiscountMap(
  restaurantId: string
): Promise<Map<string, DiscountInfo>> {
  const promotions = await prisma.promotion.findMany({
    where: { restaurantId, isActive: true },
    include: { items: true },
  });

  const now = new Date();
  const activePromotions = promotions.filter((p) => {
    if (p.startsAt && p.startsAt > now) return false;
    if (p.endsAt && p.endsAt < now) return false;
    return true;
  });

  const discountByMenuItemId = new Map<string, DiscountInfo>();
  for (const promo of activePromotions) {
    for (const link of promo.items) {
      discountByMenuItemId.set(link.menuItemId, {
        title: promo.title,
        discountType: promo.discountType,
        discountValue: promo.discountValue,
      });
    }
  }
  return discountByMenuItemId;
}

export async function getRestaurantMenuBySlug(slug: string) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { slug },
    include: {
      client: { select: { isActive: true } },
      categories: {
        orderBy: { order: "asc" },
        include: {
          items: {
            where: { isAvailable: true },
            orderBy: { order: "asc" },
          },
        },
      },
    },
  });
  if (!restaurant) return null;

  const discountByMenuItemId = await getActivePromotionDiscountMap(restaurant.id);

  return { restaurant, discountByMenuItemId };
}

export function discountedPriceCents(
  priceCents: number,
  discount?: { discountType: string; discountValue: number }
) {
  if (!discount) return priceCents;
  if (discount.discountType === "PERCENT") {
    return Math.round(priceCents * (1 - discount.discountValue / 100));
  }
  return Math.max(0, priceCents - discount.discountValue);
}

export async function getTableByCode(code: string) {
  return prisma.table.findUnique({ where: { code } });
}

// Um restaurante só funciona se ele E o cliente (que pode ter vários
// restaurantes) estiverem ativos — pausar o cliente pausa tudo dele de uma vez.
export function isRestaurantUsable(restaurant: { isActive: boolean; client: { isActive: boolean } }) {
  return restaurant.isActive && restaurant.client.isActive;
}
