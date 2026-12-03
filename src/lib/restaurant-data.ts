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
      activeMenuTheme: true,
      categories: {
        orderBy: { order: "asc" },
        include: {
          items: {
            where: { isAvailable: true },
            orderBy: { order: "asc" },
            include: {
              modifierGroups: {
                orderBy: { order: "asc" },
                include: {
                  group: {
                    include: {
                      options: { where: { isAvailable: true }, orderBy: { order: "asc" } },
                    },
                  },
                },
              },
            },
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

// Desconto do próprio produto (sempre ativo) tem prioridade sobre a
// Promoção (programada); só olha pra Promoção se o produto não tiver
// desconto próprio configurado.
export function effectiveDiscount(
  menuItem: { discountType: string | null; discountValue: number | null },
  promotionDiscount?: DiscountInfo
): { title: string | null; discountType: string; discountValue: number } | undefined {
  if (menuItem.discountType && menuItem.discountValue !== null) {
    return { title: null, discountType: menuItem.discountType, discountValue: menuItem.discountValue };
  }
  if (promotionDiscount) return promotionDiscount;
  return undefined;
}

export async function getTableByCode(code: string) {
  return prisma.table.findUnique({ where: { code } });
}

// Um restaurante só funciona se ele E o cliente (que pode ter vários
// restaurantes) estiverem ativos — pausar o cliente pausa tudo dele de uma vez.
export function isRestaurantUsable(restaurant: { isActive: boolean; client: { isActive: boolean } }) {
  return restaurant.isActive && restaurant.client.isActive;
}

// Caminho que o QR code da mesa deve apontar — se a página de boas-vindas
// estiver ativa, o cliente cai nela primeiro (e escolhe cardápio/avaliação/
// redes sociais); senão vai direto pro cardápio, como sempre foi.
export function getTableEntryPath(
  restaurant: { slug: string; welcomePageEnabled: boolean },
  table: { code: string }
) {
  const base = `/r/${restaurant.slug}/m/${table.code}`;
  return restaurant.welcomePageEnabled ? `${base}/boas-vindas` : base;
}
