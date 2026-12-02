import { prisma } from "@/lib/prisma";
import { getRestaurantFilter } from "@/lib/session";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { PageClientFilterBar } from "@/components/PageClientFilterBar";
import { AddPromotionForm } from "./AddPromotionForm";
import { PromotionRow } from "./PromotionRow";

export default async function PromocoesPage() {
  const { session, restaurantId } = await getRestaurantFilter();
  const isSuperAdmin = session.user.role === "SUPER_ADMIN";

  if (!restaurantId) {
    return (
      <div className="space-y-6">
        {isSuperAdmin && <PageClientFilterBar currentRestaurantName={session.user.restaurantName} />}
        <SearchClientPlaceholder what="as promoções" />
      </div>
    );
  }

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
      {isSuperAdmin && <PageClientFilterBar currentRestaurantName={session.user.restaurantName} />}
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
