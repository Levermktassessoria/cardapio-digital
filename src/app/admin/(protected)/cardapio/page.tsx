import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { getOrCreateSystemMenu } from "@/lib/menus";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { CardapioClient } from "./CardapioClient";

export default async function CardapioPage() {
  const { restaurantId } = await getRestaurantFilter();
  if (!restaurantId) return <SearchClientPlaceholder what="o cardápio" />;
  await requireFeaturePage("cardapio");

  const salao = await getOrCreateSystemMenu(restaurantId, "SALAO");

  const [categories, environments, featuredGroups, rodizioTiers] = await Promise.all([
    prisma.menuCategory.findMany({
      where: { restaurantId },
      orderBy: { order: "asc" },
      include: {
        items: {
          where: { menus: { some: { menuId: salao.id } } },
          orderBy: { order: "asc" },
          include: { _count: { select: { modifierGroups: true } } },
        },
      },
    }),
    prisma.environment.findMany({
      where: { restaurantId },
      orderBy: { order: "asc" },
      select: { id: true, name: true },
    }),
    prisma.featuredGroup.findMany({
      where: { restaurantId },
      orderBy: { order: "asc" },
      select: { id: true, name: true, description: true, startTime: true, endTime: true },
    }),
    prisma.menu.findMany({
      where: { restaurantId, kind: "RODIZIO" },
      orderBy: { order: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const categoriesView = categories.map((category) => ({
    id: category.id,
    name: category.name,
    description: category.description,
    startTime: category.startTime,
    endTime: category.endTime,
    isCakeCategory: category.isCakeCategory,
    minAdvanceNoticeMinutes: category.minAdvanceNoticeMinutes,
    items: category.items.map((item) => ({
      id: item.id,
      name: item.name,
      description: item.description,
      priceCents: item.priceCents,
      imageUrl: item.imageUrl,
      modelGlbUrl: item.modelGlbUrl,
      modelUsdzUrl: item.modelUsdzUrl,
      isAvailable: item.isAvailable,
      featuredGroupId: item.featuredGroupId,
      dietaryTags: item.dietaryTags,
      prepTimeMinutes: item.prepTimeMinutes,
      environmentId: item.environmentId,
      discountType: item.discountType,
      discountValue: item.discountValue,
      modifierGroupCount: item._count.modifierGroups,
      rodizioTierMenuId: item.rodizioTierMenuId,
      categoryId: item.categoryId,
      isCakeBuilder: item.isCakeBuilder,
    })),
  }));

  return (
    <CardapioClient
      categories={categoriesView}
      environments={environments}
      featuredGroups={featuredGroups}
      menuId={salao.id}
      rodizioTiers={rodizioTiers}
    />
  );
}
