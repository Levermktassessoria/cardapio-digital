import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { CardapioClient } from "../../CardapioClient";
import { DeleteRodizioTierButton } from "./DeleteRodizioTierButton";

export default async function RodizioTierPage({ params }: { params: { menuId: string } }) {
  const { restaurantId } = await getRestaurantFilter();
  if (!restaurantId) return <SearchClientPlaceholder what="o cardápio" />;
  await requireFeaturePage("cardapio");

  const menu = await prisma.menu.findFirst({
    where: { id: params.menuId, restaurantId, kind: "RODIZIO" },
  });
  if (!menu) notFound();

  const entryItem = await prisma.menuItem.findFirst({
    where: { rodizioTierMenuId: menu.id },
    select: { id: true, name: true, priceCents: true },
  });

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
          <h1 className="text-xl font-semibold text-text">Rodízio — {menu.name}</h1>
          {entryItem ? (
            <p className="mt-1 text-sm text-text-muted">
              Produto de entrada: <strong>{entryItem.name}</strong> ({(entryItem.priceCents / 100).toFixed(2)}€)
            </p>
          ) : (
            <p className="mt-1 text-sm text-warning">
              Ainda sem produto de entrada — crie ou edite um produto no Salão e vincule-o aqui.
            </p>
          )}
          <p className="mt-1 text-xs text-text-muted">
            As peças cadastradas aqui aparecem pro cliente de graça (ou com preço próprio, se marcar) —
            configure o vínculo em cada prato, botão &quot;Cardápios&quot;.
          </p>
        </div>
        <DeleteRodizioTierButton menuId={menu.id} menuName={menu.name} />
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
