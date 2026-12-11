import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  getRestaurantMenuBySlug,
  isRestaurantUsable,
  buildMenuViewCategories,
  buildFeaturedGroupsView,
  buildTranslationMap,
} from "@/lib/restaurant-data";
import { takeawayCustomerCookieName } from "@/lib/takeaway-cookies";
import { resolveTheme } from "@/lib/theme-resolve";
import { Pixels } from "@/components/Pixels";
import { TakeawayView } from "./TakeawayView";

// Nunca pode vir de cache — preço/disponibilidade/horário de funcionamento
// precisam estar sempre atualizados (mesmo critério do cardápio de mesa).
export const dynamic = "force-dynamic";

export default async function LevarPage({ params }: { params: { slug: string } }) {
  const data = await getRestaurantMenuBySlug(params.slug, "TAKEAWAY");
  if (!data) notFound();
  const { restaurant, discountByMenuItemId } = data;

  if (!isRestaurantUsable(restaurant)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-2 p-8 text-center">
        <h1 className="text-lg font-semibold text-neutral-900">Indisponível</h1>
        <p className="max-w-sm text-sm text-neutral-600">
          Este restaurante está temporariamente indisponível. Tente novamente mais tarde.
        </p>
      </div>
    );
  }

  const businessHoursRows = await prisma.businessHours.findMany({ where: { restaurantId: restaurant.id } });
  const categories = buildMenuViewCategories(
    restaurant.categories,
    restaurant.timezone,
    discountByMenuItemId,
    "TAKEAWAY",
    restaurant.cakeBuilderEnabled
  );
  const featuredGroups = buildFeaturedGroupsView(restaurant.featuredGroups, restaurant.timezone);
  const theme = resolveTheme(restaurant.activeMenuTheme, restaurant.activeSeasonalTheme);

  const translationRows =
    restaurant.enabledLanguages.length > 0
      ? await prisma.translation.findMany({ where: { restaurantId: restaurant.id } })
      : [];
  const translations = buildTranslationMap(translationRows);

  const customerId = cookies().get(takeawayCustomerCookieName(params.slug))?.value;
  const customer = customerId
    ? await prisma.customer.findFirst({
        where: { id: customerId, restaurantId: restaurant.id },
        select: { id: true, name: true, phone: true, email: true },
      })
    : null;

  return (
    <>
      <Pixels metaPixelId={restaurant.metaPixelId} gaMeasurementId={restaurant.gaMeasurementId} />
      <TakeawayView
        restaurantSlug={restaurant.slug}
        restaurantName={restaurant.name}
        brandColor={restaurant.brandColor}
        logoUrl={restaurant.logoUrl}
        theme={theme}
        categories={categories}
        featuredGroups={featuredGroups}
        enabledLanguages={restaurant.enabledLanguages}
        translations={translations}
        address={restaurant.address}
        openingHoursText={restaurant.openingHoursText}
        businessHours={businessHoursRows.map((h) => ({ dayOfWeek: h.dayOfWeek, startTime: h.startTime, endTime: h.endTime }))}
        timezone={restaurant.timezone}
        whatsappNumber={restaurant.whatsappNumber}
        initialCustomer={customer}
        waitingBackgroundColor={restaurant.waitingBackgroundColor}
        waitingButtonColor={restaurant.waitingButtonColor}
      />
    </>
  );
}
