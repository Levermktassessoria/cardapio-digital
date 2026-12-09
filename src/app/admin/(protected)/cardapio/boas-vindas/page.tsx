import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { WelcomePageForm } from "./WelcomePageForm";

export default async function BoasVindasAdminPage() {
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="a página de boas-vindas" />;
  await requireFeaturePage("cardapio");

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: ctx.restaurantId },
    include: { activeMenuTheme: { select: { name: true, decoration: true } } },
  });
  if (!restaurant) return null;

  return <WelcomePageForm restaurant={restaurant} activeThemeDecoration={restaurant.activeMenuTheme?.decoration ?? "none"} activeThemeName={restaurant.activeMenuTheme?.name ?? null} />;
}
