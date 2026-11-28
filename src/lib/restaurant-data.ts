import { prisma } from "@/lib/prisma";

export async function getRestaurantMenuBySlug(slug: string) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { slug },
    include: {
      categories: {
        orderBy: { order: "asc" },
        include: {
          items: {
            where: { isAvailable: true },
            orderBy: { order: "asc" },
          },
        },
      },
      promotions: {
        where: { isActive: true },
        include: { items: true },
      },
    },
  });
  if (!restaurant) return null;

  const now = new Date();
  const activePromotions = restaurant.promotions.filter((p) => {
    if (p.startsAt && p.startsAt > now) return false;
    if (p.endsAt && p.endsAt < now) return false;
    return true;
  });

  const discountByMenuItemId = new Map<string, { title: string; discountType: string; discountValue: number }>();
  for (const promo of activePromotions) {
    for (const link of promo.items) {
      discountByMenuItemId.set(link.menuItemId, {
        title: promo.title,
        discountType: promo.discountType,
        discountValue: promo.discountValue,
      });
    }
  }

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
