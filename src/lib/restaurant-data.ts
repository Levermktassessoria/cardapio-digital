import { prisma } from "@/lib/prisma";
import { sortCategoriesBySchedule, isFeaturedGroupActiveNow, getCurrentMinutesInTimezone } from "@/lib/menu-schedule";

// Organiza as linhas de Translation num mapa idioma -> "entityType:entityId:field" ->
// texto, pra consulta instantânea no cliente ao trocar de idioma (sem bater
// no servidor de novo a cada troca).
export function buildTranslationMap(
  rows: { language: string; entityType: string; entityId: string; field: string; text: string }[]
): Record<string, Record<string, string>> {
  const map: Record<string, Record<string, string>> = {};
  for (const row of rows) {
    const key = `${row.entityType}:${row.entityId}:${row.field}`;
    if (!map[row.language]) map[row.language] = {};
    map[row.language][key] = row.text;
  }
  return map;
}

export type DiscountInfo = {
  title: string;
  promotionId: string | null;
  discountType: string;
  discountValue: number;
  badgeColor: string | null;
};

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
        promotionId: promo.id,
        discountType: promo.discountType,
        discountValue: promo.discountValue,
        badgeColor: promo.badgeColor,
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
      featuredGroups: { orderBy: { order: "asc" } },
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
              tags: { include: { tag: true } },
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
):
  | { title: string | null; promotionId: string | null; discountType: string; discountValue: number; badgeColor: string | null }
  | undefined {
  if (menuItem.discountType && menuItem.discountValue !== null) {
    return {
      title: null,
      promotionId: null,
      discountType: menuItem.discountType,
      discountValue: menuItem.discountValue,
      badgeColor: null,
    };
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

// Só devolve os grupos de destaque ATIVOS agora (ordem já é a ordem
// configurada no painel) — fora do horário, o grupo nem chega no MenuView,
// some inteiro do cardápio público (os pratos dele continuam normais na
// categoria de verdade deles).
export function buildFeaturedGroupsView(
  groups: { id: string; name: string; description: string | null; startTime: string | null; endTime: string | null }[],
  timezone: string,
  now: Date = new Date()
) {
  const nowMinutes = getCurrentMinutesInTimezone(timezone, now);
  return groups
    .filter((g) => isFeaturedGroupActiveNow(g.startTime, g.endTime, nowMinutes))
    .map((g) => ({ id: g.id, name: g.name, description: g.description }));
}

// Converte a linha do banco (MenuTheme) pro formato que o MenuView espera —
// usado tanto no cardápio público quanto na pré-visualização do painel.
export function toMenuThemeView(theme: {
  id: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundType: string;
  backgroundColor: string;
  backgroundColor2: string | null;
  backgroundImageUrl: string | null;
  categoryTitleFont: string;
  productTitleFont: string;
  descriptionFont: string;
  cardStyle: string;
  decoration: string;
  bannerType: string;
  bannerText: string | null;
  bannerImageUrls: string[];
}) {
  return {
    id: theme.id,
    primaryColor: theme.primaryColor,
    secondaryColor: theme.secondaryColor,
    backgroundType: theme.backgroundType as "COLOR" | "GRADIENT" | "IMAGE",
    backgroundColor: theme.backgroundColor,
    backgroundColor2: theme.backgroundColor2,
    backgroundImageUrl: theme.backgroundImageUrl,
    categoryTitleFont: theme.categoryTitleFont,
    productTitleFont: theme.productTitleFont,
    descriptionFont: theme.descriptionFont,
    cardStyle: theme.cardStyle,
    decoration: theme.decoration,
    bannerType: theme.bannerType as "logo" | "text" | "carousel",
    bannerText: theme.bannerText,
    bannerImageUrls: theme.bannerImageUrls,
  };
}

type MenuViewSourceCategory = {
  id: string;
  name: string;
  description: string | null;
  startTime: string | null;
  endTime: string | null;
  items: {
    id: string;
    name: string;
    description: string | null;
    imageUrl: string | null;
    priceCents: number;
    featuredGroupId: string | null;
    discountType: string | null;
    discountValue: number | null;
    dietaryTags: string | null;
    tags: { tag: { id: string; name: string; description: string | null } }[];
    modifierGroups: {
      group: {
        id: string;
        name: string;
        isRequired: boolean;
        allowMultiple: boolean;
        pricingMode: "ADDITIVE" | "ABSOLUTE";
        options: { id: string; name: string; priceCents: number }[];
      };
    }[];
  }[];
};

// Monta o formato de categorias/pratos que o MenuView espera — usado tanto
// no cardápio público quanto na pré-visualização do painel (mesmos dados,
// mesma transformação, pra nunca divergir).
export function buildMenuViewCategories(
  categories: MenuViewSourceCategory[],
  timezone: string,
  discountByMenuItemId: Map<string, DiscountInfo>
) {
  const sorted = sortCategoriesBySchedule(categories, timezone);
  return sorted.map((category) => ({
    id: category.id,
    name: category.name,
    description: category.description,
    isActiveNow: category.isActiveNow,
    items: category.items.map((item) => {
      const discount = effectiveDiscount(item, discountByMenuItemId.get(item.id));
      return {
        id: item.id,
        name: item.name,
        description: item.description,
        imageUrl: item.imageUrl,
        priceCents: item.priceCents,
        finalPriceCents: discountedPriceCents(item.priceCents, discount),
        promotionTitle: discount?.title ?? null,
        promotionId: discount?.promotionId ?? null,
        promotionBadgeColor: discount?.badgeColor ?? null,
        featuredGroupId: item.featuredGroupId,
        dietaryTags: item.dietaryTags
          ? item.dietaryTags.split(",").map((t: string) => t.trim()).filter(Boolean)
          : [],
        tags: item.tags.map((link) => ({
          id: link.tag.id,
          name: link.tag.name,
          description: link.tag.description,
        })),
        modifierGroups: item.modifierGroups.map((link) => ({
          id: link.group.id,
          name: link.group.name,
          isRequired: link.group.isRequired,
          allowMultiple: link.group.allowMultiple,
          pricingMode: link.group.pricingMode,
          options: link.group.options.map((o) => ({
            id: o.id,
            name: o.name,
            priceCents: o.priceCents,
          })),
        })),
      };
    }),
  }));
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
