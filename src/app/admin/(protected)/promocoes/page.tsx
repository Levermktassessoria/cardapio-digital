import { prisma } from "@/lib/prisma";
import { getRestaurantFilter } from "@/lib/session";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { AddPromotionForm } from "./AddPromotionForm";
import { PromotionRow } from "./PromotionRow";

export default async function PromocoesPage() {
  const { restaurantId } = await getRestaurantFilter();
  if (!restaurantId) return <SearchClientPlaceholder what="as promoções" />;

  const [promotions, menuItems] = await Promise.all([
    prisma.promotion.findMany({
      where: { restaurantId },
      include: { items: { include: { menuItem: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.menuItem.findMany({
      where: { restaurantId },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <AddPromotionForm menuItems={menuItems} />
      <div className="space-y-3">
        {promotions.map((promo) => (
          <PromotionRow key={promo.id} promotion={promo} />
        ))}
        {promotions.length === 0 && (
          <p className="text-sm text-neutral-500">Ainda sem promoções criadas.</p>
        )}
      </div>
    </div>
  );
}
