import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { KdsBoard } from "@/components/KdsBoard";

export default async function CozinhaPage({ params }: { params: { slug: string } }) {
  const restaurant = await prisma.restaurant.findUnique({ where: { slug: params.slug } });
  if (!restaurant) notFound();

  return (
    <KdsBoard
      restaurantId={restaurant.id}
      destination="KITCHEN"
      brandColor={restaurant.brandColor}
      title={`Cozinha · ${restaurant.name}`}
      otherScreenUrl={`/r/${restaurant.slug}/balcao`}
      otherScreenLabel="o balcão"
    />
  );
}
