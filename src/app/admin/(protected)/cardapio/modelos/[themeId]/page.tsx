import { notFound } from "next/navigation";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { getOwnTheme } from "@/lib/actions/menu-themes";
import {
  getRestaurantMenuBySlug,
  getActivePromotionDiscountMap,
  buildMenuViewCategories,
  buildFeaturedGroupsView,
} from "@/lib/restaurant-data";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { ThemeEditorForm } from "./ThemeEditorForm";

export default async function ThemeEditorPage({ params }: { params: { themeId: string } }) {
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="o editor de modelo" />;
  await requireFeaturePage("cardapio");

  const theme = await getOwnTheme(params.themeId);
  if (!theme) notFound();

  const data = await getRestaurantMenuBySlug(ctx.restaurantSlug);
  if (!data) notFound();

  const discountByMenuItemId = await getActivePromotionDiscountMap(ctx.restaurantId);
  const categories = buildMenuViewCategories(data.restaurant.categories, data.restaurant.timezone, discountByMenuItemId);
  const featuredGroups = buildFeaturedGroupsView(data.restaurant.featuredGroups, data.restaurant.timezone);

  return (
    <ThemeEditorForm
      theme={theme}
      isActive={data.restaurant.activeMenuThemeId === theme.id}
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
