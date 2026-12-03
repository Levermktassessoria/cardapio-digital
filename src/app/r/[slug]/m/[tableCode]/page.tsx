import { notFound } from "next/navigation";
import {
  getRestaurantMenuBySlug,
  getTableByCode,
  discountedPriceCents,
  effectiveDiscount,
  isRestaurantUsable,
} from "@/lib/restaurant-data";
import { sortCategoriesBySchedule } from "@/lib/menu-schedule";
import { Pixels } from "@/components/Pixels";
import { MenuView } from "./MenuView";

export const dynamic = "force-dynamic";

export default async function MenuPage({
  params,
}: {
  params: { slug: string; tableCode: string };
}) {
  const data = await getRestaurantMenuBySlug(params.slug);
  if (!data) notFound();
  const { restaurant, discountByMenuItemId } = data;

  if (!isRestaurantUsable(restaurant)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-2 p-8 text-center">
        <h1 className="text-lg font-semibold text-neutral-900">Cardápio indisponível</h1>
        <p className="max-w-sm text-sm text-neutral-600">
          Este restaurante está temporariamente indisponível. Tente novamente mais tarde.
        </p>
      </div>
    );
  }

  const table = await getTableByCode(params.tableCode);
  if (!table || table.restaurantId !== restaurant.id) notFound();

  const sorted = sortCategoriesBySchedule(restaurant.categories, restaurant.timezone);

  const categories = sorted.map((category) => ({
    id: category.id,
    name: category.name,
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
        isFeatured: item.isFeatured,
        dietaryTags: item.dietaryTags
          ? item.dietaryTags.split(",").map((t) => t.trim()).filter(Boolean)
          : [],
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

  const theme = restaurant.activeMenuTheme
    ? {
        primaryColor: restaurant.activeMenuTheme.primaryColor,
        secondaryColor: restaurant.activeMenuTheme.secondaryColor,
        backgroundType: restaurant.activeMenuTheme.backgroundType as "COLOR" | "GRADIENT" | "IMAGE",
        backgroundColor: restaurant.activeMenuTheme.backgroundColor,
        backgroundColor2: restaurant.activeMenuTheme.backgroundColor2,
        backgroundImageUrl: restaurant.activeMenuTheme.backgroundImageUrl,
        headingFont: restaurant.activeMenuTheme.headingFont,
        decoration: restaurant.activeMenuTheme.decoration,
      }
    : null;

  return (
    <>
      <Pixels metaPixelId={restaurant.metaPixelId} gaMeasurementId={restaurant.gaMeasurementId} />
      <MenuView
        restaurantSlug={restaurant.slug}
        restaurantId={restaurant.id}
        restaurantName={restaurant.name}
        brandColor={restaurant.brandColor}
        googleReviewUrl={restaurant.googleReviewUrl}
        tableCode={params.tableCode}
        categories={categories}
        theme={theme}
      />
    </>
  );
}
