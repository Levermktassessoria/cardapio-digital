import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { getOrCreateSystemMenu } from "@/lib/menus";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { CardapioClient } from "../CardapioClient";

export default async function CardapioTakeawayPage() {
  const { restaurantId } = await getRestaurantFilter();
  if (!restaurantId) return <SearchClientPlaceholder what="o cardápio de takeaway" />;
  await requireFeaturePage("cardapio");

  const takeaway = await getOrCreateSystemMenu(restaurantId, "TAKEAWAY");

  const [restaurant, categories, environments, featuredGroups] = await Promise.all([
    prisma.restaurant.findUnique({ where: { id: restaurantId }, select: { cakeBuilderEnabled: true } }),
    prisma.menuCategory.findMany({
      where: { restaurantId },
      orderBy: { order: "asc" },
      include: {
        items: {
          where: { menus: { some: { menuId: takeaway.id } } },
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
      categoryId: item.categoryId,
      isCakeBuilder: item.isCakeBuilder,
    })),
  }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Cardápio — Takeaway</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Só os pratos marcados aqui aparecem pro cliente que pedir pra levar. As categorias são as mesmas do
          cardápio de salão — um prato pode estar nos dois.
        </p>
      </div>
      <CardapioClient
        categories={categoriesView}
        environments={environments}
        featuredGroups={featuredGroups}
        menuId={takeaway.id}
        allowCakeCategorySettings={!!restaurant?.cakeBuilderEnabled}
      />
    </div>
  );
}
