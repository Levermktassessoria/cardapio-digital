import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { KdsBoard } from "@/components/KdsBoard";
import { isRestaurantUsable } from "@/lib/restaurant-data";

export default async function BalcaoPage({ params }: { params: { slug: string } }) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { slug: params.slug },
    include: { client: { select: { isActive: true } } },
  });
  if (!restaurant) notFound();
  if (!isRestaurantUsable(restaurant)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-2 p-8 text-center">
        <h1 className="text-lg font-semibold text-neutral-900">Acesso pausado</h1>
        <p className="max-w-sm text-sm text-neutral-600">
          O acesso deste restaurante está temporariamente pausado.
        </p>
      </div>
    );
  }

  return (
    <KdsBoard
      restaurantId={restaurant.id}
      destination="COUNTER"
      brandColor={restaurant.brandColor}
      title={`Balcão · ${restaurant.name}`}
      otherScreenUrl={`/r/${restaurant.slug}/cozinha`}
      otherScreenLabel="a cozinha"
    />
  );
}
