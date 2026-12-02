import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getTableByCode, isRestaurantUsable } from "@/lib/restaurant-data";
import { WelcomeView } from "@/components/WelcomeView";

// Primeira coisa que o cliente vê ao escanear o QR (quando ativada) — nunca
// pode vir de cache, senão uma alteração no painel (cor, texto, ativar/
// desativar) não aparece sem o cliente recarregar.
export const dynamic = "force-dynamic";

export default async function BoasVindasPage({
  params,
}: {
  params: { slug: string; tableCode: string };
}) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { slug: params.slug },
    include: { client: { select: { isActive: true } } },
  });
  if (!restaurant) notFound();

  const table = await getTableByCode(params.tableCode);
  if (!table || table.restaurantId !== restaurant.id) notFound();

  const menuHref = `/r/${params.slug}/m/${params.tableCode}`;

  if (!isRestaurantUsable(restaurant)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-2 p-8 text-center">
        <h1 className="text-lg font-semibold text-neutral-900">Cardápio indisponível</h1>
        <p className="max-w-sm text-sm text-neutral-600">
          Este restaurante está temporariamente indisponível. Tente novamente mais tarde.
        </p>
      </div>
    );
  }

  // Se o dono desativou a página de boas-vindas depois do QR já impresso,
  // manda direto pro cardápio em vez de travar o cliente aqui.
  if (!restaurant.welcomePageEnabled) {
    redirect(menuHref);
  }

  return (
    <div className="relative min-h-screen w-full">
      <WelcomeView
        restaurantName={restaurant.name}
        brandColor={restaurant.brandColor}
        logoUrl={restaurant.logoUrl}
        title={restaurant.welcomeTitle}
        backgroundType={restaurant.welcomeBackgroundType as "COLOR" | "IMAGE"}
        backgroundColor={restaurant.welcomeBackgroundColor}
        backgroundImageUrl={restaurant.welcomeBackgroundImageUrl}
        menuButtonText={restaurant.welcomeMenuButtonText}
        reviewButtonText={restaurant.welcomeReviewButtonText}
        instagramUrl={restaurant.welcomeInstagramUrl}
        instagramButtonText={restaurant.welcomeInstagramButtonText}
        menuHref={menuHref}
        reviewHref={`/r/${params.slug}/avaliar`}
        interactive
      />
    </div>
  );
}
