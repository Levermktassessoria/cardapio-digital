import Link from "next/link";
import { notFound } from "next/navigation";
import { getRestaurantFilter } from "@/lib/session";
import { getThemeForPreview } from "@/lib/actions/menu-themes";
import {
  getRestaurantMenuBySlug,
  getActivePromotionDiscountMap,
  buildMenuViewCategories,
  buildFeaturedGroupsView,
} from "@/lib/restaurant-data";
import { resolveTheme } from "@/lib/theme-resolve";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { MenuView } from "@/app/r/[slug]/m/[tableCode]/MenuView";

export default async function ThemePreviewPage({ params }: { params: { themeId: string } }) {
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="a pré-visualização do modelo" />;

  const theme = await getThemeForPreview(params.themeId);
  if (!theme) notFound();

  const data = await getRestaurantMenuBySlug(ctx.restaurantSlug);
  if (!data) notFound();

  const discountByMenuItemId = await getActivePromotionDiscountMap(ctx.restaurantId);
  const categories = buildMenuViewCategories(data.restaurant.categories, data.restaurant.timezone, discountByMenuItemId);
  const featuredGroups = buildFeaturedGroupsView(data.restaurant.featuredGroups, data.restaurant.timezone);

  return (
    <div className="min-h-screen bg-neutral-900">
      {/* sticky (não fixed+inset-0) de propósito — em navegador de celular de
          verdade, fixed+inset:0 com a barra de endereço aparecendo/sumindo
          pode fazer esse cabeçalho ficar fora da área visível; sticky não
          tem esse problema e continua sempre alcançável rolando pra cima. */}
      <div className="sticky top-0 z-50 flex items-center justify-between bg-neutral-900 px-4 py-2 text-white">
        <Link href="/admin/cardapio/modelos" className="text-sm">
          ← Voltar pra central de modelos
        </Link>
        <p className="text-sm font-medium">Pré-visualizando: {theme.name}</p>
      </div>
      <MenuView
        restaurantSlug={data.restaurant.slug}
        restaurantId={data.restaurant.id}
        restaurantName={data.restaurant.name}
        brandColor={data.restaurant.brandColor}
        logoUrl={data.restaurant.logoUrl}
        googleReviewUrl={data.restaurant.googleReviewUrl}
        tableCode="preview"
        categories={categories}
        theme={resolveTheme(theme, null)}
        featuredGroups={featuredGroups}
        previewMode
        address={data.restaurant.address}
        openingHoursText={data.restaurant.openingHoursText}
      />
    </div>
  );
}
