import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { KdsBoard } from "@/components/KdsBoard";
import { isRestaurantUsable } from "@/lib/restaurant-data";

export default async function EnvironmentKdsPage({
  params,
}: {
  params: { slug: string; envSlug: string };
}) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { slug: params.slug },
    include: {
      client: { select: { isActive: true } },
      environments: { orderBy: { order: "asc" }, select: { id: true, slug: true, name: true } },
    },
  });
  if (!restaurant) notFound();

  const environment = restaurant.environments.find((e) => e.slug === params.envSlug);
  if (!environment) notFound();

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

  const otherEnvironments = restaurant.environments
    .filter((e) => e.id !== environment.id)
    .map((e) => ({ href: `/r/${restaurant.slug}/${e.slug}`, label: e.name }));

  return (
    <KdsBoard
      restaurantId={restaurant.id}
      environmentId={environment.id}
      brandColor={restaurant.brandColor}
      title={`${environment.name} · ${restaurant.name}`}
      otherEnvironments={otherEnvironments}
    />
  );
}
