import { notFound } from "next/navigation";
import {
  getRestaurantMenuBySlug,
  getTableByCode,
  isRestaurantUsable,
  buildMenuViewCategories,
  buildFeaturedGroupsView,
  buildTranslationMap,
} from "@/lib/restaurant-data";
import { resolveTheme } from "@/lib/theme-resolve";
import { prisma } from "@/lib/prisma";
import { Pixels } from "@/components/Pixels";
import { MenuView } from "./MenuView";

export const dynamic = "force-dynamic";

export default async function MenuPage({
  params,
}: {
  params: { slug: string; tableCode: string };
}) {
  const data = await getRestaurantMenuBySlug(params.slug, "SALAO");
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

  const categories = buildMenuViewCategories(restaurant.categories, restaurant.timezone, discountByMenuItemId);
  const featuredGroups = buildFeaturedGroupsView(restaurant.featuredGroups, restaurant.timezone);

  const theme = resolveTheme(restaurant.activeMenuTheme, restaurant.activeSeasonalTheme);

  const translationRows =
    restaurant.enabledLanguages.length > 0
      ? await prisma.translation.findMany({ where: { restaurantId: restaurant.id } })
      : [];
  const translations = buildTranslationMap(translationRows);

  return (
    <>
      <Pixels metaPixelId={restaurant.metaPixelId} gaMeasurementId={restaurant.gaMeasurementId} />
      <MenuView
        restaurantSlug={restaurant.slug}
        restaurantId={restaurant.id}
        restaurantName={restaurant.name}
        brandColor={restaurant.brandColor}
        logoUrl={restaurant.logoUrl}
        googleReviewUrl={restaurant.googleReviewUrl}
        tableCode={params.tableCode}
        categories={categories}
        theme={theme}
        featuredGroups={featuredGroups}
        enabledLanguages={restaurant.enabledLanguages}
        translations={translations}
        address={restaurant.address}
        openingHoursText={restaurant.openingHoursText}
        isStaffOrderTable={table.isStaffOrderTable}
        waitingBackgroundColor={restaurant.waitingBackgroundColor}
        waitingButtonColor={restaurant.waitingButtonColor}
      />
    </>
  );
}
