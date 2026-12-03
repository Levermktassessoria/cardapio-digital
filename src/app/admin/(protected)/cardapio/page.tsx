import { prisma } from "@/lib/prisma";
import { getRestaurantFilter } from "@/lib/session";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { CardapioClient } from "./CardapioClient";

export default async function CardapioPage() {
  const { restaurantId } = await getRestaurantFilter();
  if (!restaurantId) return <SearchClientPlaceholder what="o cardápio" />;

  const [categories, environments, restaurant] = await Promise.all([
    prisma.menuCategory.findMany({
      where: { restaurantId },
      orderBy: { order: "asc" },
      include: {
        items: {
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
    prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: { highlightSectionTitle: true, highlightSectionDescription: true },
    }),
  ]);

  const categoriesView = categories.map((category) => ({
    id: category.id,
    name: category.name,
    description: category.description,
    startTime: category.startTime,
    endTime: category.endTime,
    items: category.items.map((item) => ({
      id: item.id,
      name: item.name,
      description: item.description,
      priceCents: item.priceCents,
      imageUrl: item.imageUrl,
      isAvailable: item.isAvailable,
      isFeatured: item.isFeatured,
      dietaryTags: item.dietaryTags,
      prepTimeMinutes: item.prepTimeMinutes,
      environmentId: item.environmentId,
      discountType: item.discountType,
      discountValue: item.discountValue,
      modifierGroupCount: item._count.modifierGroups,
    })),
  }));

  return (
    <CardapioClient
      categories={categoriesView}
      environments={environments}
      highlightSectionTitle={restaurant?.highlightSectionTitle ?? "Sugestões da casa"}
      highlightSectionDescription={restaurant?.highlightSectionDescription ?? ""}
    />
  );
}
