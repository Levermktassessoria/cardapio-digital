import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ReviewForm } from "./ReviewForm";

export default async function AvaliarPage({ params }: { params: { slug: string } }) {
  const restaurant = await prisma.restaurant.findUnique({ where: { slug: params.slug } });
  if (!restaurant) notFound();

  return (
    <div className="min-h-screen bg-neutral-50 p-4">
      <header
        className="mb-6 rounded-xl px-4 py-5 text-white"
        style={{ backgroundColor: restaurant.brandColor }}
      >
        <h1 className="text-xl font-semibold">{restaurant.name}</h1>
        <p className="text-sm opacity-80">A sua opinião é importante</p>
      </header>

      {restaurant.googleReviewUrl && (
        <a
          href={restaurant.googleReviewUrl}
          target="_blank"
          rel="noreferrer"
          className="mb-6 block rounded-xl border p-4 text-center font-medium"
          style={{ color: restaurant.brandColor, borderColor: restaurant.brandColor }}
        >
          ⭐ Avaliar no Google
        </a>
      )}

      <ReviewForm restaurantSlug={restaurant.slug} brandColor={restaurant.brandColor} />
    </div>
  );
}
