import Link from "next/link";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { ensureStaffOrderTable } from "@/lib/actions/tables";
import {
  getRestaurantMenuBySlug,
  buildMenuViewCategories,
  buildFeaturedGroupsView,
  buildTranslationMap,
} from "@/lib/restaurant-data";
import { resolveTheme } from "@/lib/theme-resolve";
import { prisma } from "@/lib/prisma";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { MenuView } from "@/app/r/[slug]/m/[tableCode]/MenuView";

export const dynamic = "force-dynamic";

// Pro dono/funcionário fazerem um pedido manualmente pelo balcão (cliente
// que não quis usar o celular, ou chegou sem passar pelo QR code) — o
// MESMO cardápio e fluxo de pedido do cliente, só pra pedir, sem nada de
// edição. Usa uma "mesa" virtual (Balcão) só pra ter um tableCode válido;
// na cozinha/balcão o pedido aparece com "Balcão" no lugar do nome da mesa.
export default async function PedidoManualPage() {
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="o pedido manual" />;
  await requireFeaturePage("cardapio");

  const [tableCode, data] = await Promise.all([
    ensureStaffOrderTable(),
    getRestaurantMenuBySlug(ctx.restaurantSlug),
  ]);
  if (!data) return <SearchClientPlaceholder what="o pedido manual" />;
  const { restaurant, discountByMenuItemId } = data;

  const categories = buildMenuViewCategories(restaurant.categories, restaurant.timezone, discountByMenuItemId);
  const featuredGroups = buildFeaturedGroupsView(restaurant.featuredGroups, restaurant.timezone);
  const theme = resolveTheme(restaurant.activeMenuTheme, restaurant.activeSeasonalTheme);

  const translationRows =
    restaurant.enabledLanguages.length > 0
      ? await prisma.translation.findMany({ where: { restaurantId: restaurant.id } })
      : [];
  const translations = buildTranslationMap(translationRows);

  return (
    // No celular, fica no fluxo normal da página (sticky de propósito —
    // fixed+inset:0 com a barra de endereço do celular aparecendo/sumindo
    // pode deixar o cabeçalho fora da área visível). A partir de md:, o
    // painel admin tem uma barra lateral fixa do lado — sem escapar dela,
    // o cardápio ficava espremido numa coluna estreita com um vazio do
    // lado; md:fixed+inset:0 cobre a tela toda (sem esse problema de
    // celular, que só existe em telas pequenas).
    <div className="relative min-h-screen bg-neutral-100 md:fixed md:inset-0 md:z-40 md:overflow-y-auto">
      <div className="sticky top-0 z-50 flex items-center gap-3 border-b bg-white px-4 py-2">
        <Link href="/admin/cardapio" className="text-sm font-medium text-neutral-700">
          ← Voltar
        </Link>
        <p className="text-sm text-neutral-500">Fazer pedido manualmente (Balcão)</p>
      </div>
      <MenuView
        restaurantSlug={restaurant.slug}
        restaurantId={restaurant.id}
        restaurantName={restaurant.name}
        brandColor={restaurant.brandColor}
        logoUrl={restaurant.logoUrl}
        googleReviewUrl={restaurant.googleReviewUrl}
        tableCode={tableCode}
        categories={categories}
        theme={theme}
        featuredGroups={featuredGroups}
        enabledLanguages={restaurant.enabledLanguages}
        translations={translations}
        address={restaurant.address}
        openingHoursText={restaurant.openingHoursText}
        isStaffOrderTable
      />
    </div>
  );
}
