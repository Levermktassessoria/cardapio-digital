import { prisma } from "@/lib/prisma";
import { getRestaurantFilter } from "@/lib/session";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { WelcomePageForm } from "./WelcomePageForm";

export default async function BoasVindasAdminPage() {
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="a página de boas-vindas" />;

  const restaurant = await prisma.restaurant.findUnique({ where: { id: ctx.restaurantId } });
  if (!restaurant) return null;

  return <WelcomePageForm restaurant={restaurant} />;
}
