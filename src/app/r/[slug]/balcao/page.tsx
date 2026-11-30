import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { KdsBoard } from "@/components/KdsBoard";

export default async function BalcaoPage({ params }: { params: { slug: string } }) {
  const restaurant = await prisma.restaurant.findUnique({ where: { slug: params.slug } });
  if (!restaurant) notFound();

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
