import { notFound } from "next/navigation";
import { getRestaurantMenuBySlug, getTableByCode, discountedPriceCents } from "@/lib/restaurant-data";
import { Pixels } from "@/components/Pixels";
import { MenuView } from "./MenuView";

export default async function MenuPage({
  params,
}: {
  params: { slug: string; tableCode: string };
}) {
  const data = await getRestaurantMenuBySlug(params.slug);
  if (!data) notFound();
  const { restaurant, discountByMenuItemId } = data;

  const table = await getTableByCode(params.tableCode);
  if (!table || table.restaurantId !== restaurant.id) notFound();

  const categories = restaurant.categories.map((category) => ({
    id: category.id,
    name: category.name,
    items: category.items.map((item) => {
      const discount = discountByMenuItemId.get(item.id);
      return {
        id: item.id,
        name: item.name,
        description: item.description,
        imageUrl: item.imageUrl,
        priceCents: item.priceCents,
        finalPriceCents: discountedPriceCents(item.priceCents, discount),
        promotionTitle: discount?.title ?? null,
        isFeatured: item.isFeatured,
      };
    }),
  }));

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
      />
    </>
  );
}
