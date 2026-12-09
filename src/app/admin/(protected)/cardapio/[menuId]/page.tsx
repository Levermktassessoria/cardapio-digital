import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { CardapioClient } from "../CardapioClient";
import { DeleteMenuButton } from "./DeleteMenuButton";

export default async function CustomCardapioPage({ params }: { params: { menuId: string } }) {
  const { restaurantId } = await getRestaurantFilter();
  if (!restaurantId) return <SearchClientPlaceholder what="o cardápio" />;
  await requireFeaturePage("cardapio");

  const menu = await prisma.menu.findFirst({
    where: { id: params.menuId, restaurantId, kind: "CUSTOM" },
  });
  if (!menu) notFound();

  const [categories, environments, featuredGroups] = await Promise.all([
    prisma.menuCategory.findMany({
      where: { restaurantId },
      orderBy: { order: "asc" },
      include: {
        items: {
          where: { menus: { some: { menuId: menu.id } } },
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
    })),
  }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Cardápio — {menu.name}</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Só organização interna por enquanto — ainda sem tela pública própria.
          </p>
        </div>
        <DeleteMenuButton menuId={menu.id} menuName={menu.name} />
      </div>
      <CardapioClient
        categories={categoriesView}
        environments={environments}
        featuredGroups={featuredGroups}
        menuId={menu.id}
      />
    </div>
  );
}
