import { prisma } from "@/lib/prisma";
import { requireRestaurantSession } from "@/lib/session";
import { AddPromotionForm } from "./AddPromotionForm";
import { PromotionRow } from "./PromotionRow";

export default async function PromocoesPage() {
  const session = await requireRestaurantSession();

  const [promotions, menuItems] = await Promise.all([
    prisma.promotion.findMany({
      where: { restaurantId: session.user.restaurantId },
      include: { items: { include: { menuItem: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.menuItem.findMany({
      where: { restaurantId: session.user.restaurantId },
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
