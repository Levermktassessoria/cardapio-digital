import Link from "next/link";
import { notFound } from "next/navigation";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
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
  await requireFeaturePage("cardapio");

  const theme = await getThemeForPreview(params.themeId);
  if (!theme) notFound();

  const data = await getRestaurantMenuBySlug(ctx.restaurantSlug);
  if (!data) notFound();

  const discountByMenuItemId = await getActivePromotionDiscountMap(ctx.restaurantId);
  const categories = buildMenuViewCategories(data.restaurant.categories, data.restaurant.timezone, discountByMenuItemId);
  const featuredGroups = buildFeaturedGroupsView(data.restaurant.featuredGroups, data.restaurant.timezone);

  return (
    // No celular, fica no fluxo normal da página (sticky de propósito —
    // fixed+inset:0 com a barra de endereço do celular aparecendo/sumindo
    // pode deixar o cabeçalho fora da área visível). A partir de md:, o
    // painel admin tem uma barra lateral fixa do lado — sem escapar dela,
    // o cardápio ficava espremido numa coluna estreita com um vazio do
    // lado; md:fixed+inset:0 cobre a tela toda (sem esse problema de
    // celular, que só existe em telas pequenas).
    <div className="relative min-h-screen bg-neutral-900 md:fixed md:inset-0 md:z-40 md:overflow-y-auto">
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
