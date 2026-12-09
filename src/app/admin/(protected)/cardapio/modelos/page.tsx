import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { ensurePresetThemes, listThemesForGallery } from "@/lib/actions/menu-themes";
import {
  getRestaurantMenuBySlug,
  getActivePromotionDiscountMap,
  buildMenuViewCategories,
  buildFeaturedGroupsView,
} from "@/lib/restaurant-data";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { ModelosGalleryClient } from "./ModelosGalleryClient";

export default async function ModelosPage() {
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="a central de modelos" />;
  await requireFeaturePage("cardapio");

  await ensurePresetThemes();
  const [{ presets, own, activeMenuThemeId }, data] = await Promise.all([
    listThemesForGallery(),
    getRestaurantMenuBySlug(ctx.restaurantSlug),
  ]);
  if (!data) return <SearchClientPlaceholder what="a central de modelos" />;

  const discountByMenuItemId = await getActivePromotionDiscountMap(ctx.restaurantId);
  const categories = buildMenuViewCategories(data.restaurant.categories, data.restaurant.timezone, discountByMenuItemId);
  const featuredGroups = buildFeaturedGroupsView(data.restaurant.featuredGroups, data.restaurant.timezone);

  return (
    <ModelosGalleryClient
      presets={presets}
      own={own}
      activeMenuThemeId={activeMenuThemeId}
      restaurant={{
        slug: data.restaurant.slug,
        id: data.restaurant.id,
        name: data.restaurant.name,
        brandColor: data.restaurant.brandColor,
        logoUrl: data.restaurant.logoUrl,
        googleReviewUrl: data.restaurant.googleReviewUrl,
        address: data.restaurant.address,
        openingHoursText: data.restaurant.openingHoursText,
      }}
      categories={categories}
      featuredGroups={featuredGroups}
    />
  );
}
