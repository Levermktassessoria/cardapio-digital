import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { isRestaurantUsable, buildTranslationMap } from "@/lib/restaurant-data";
import { BoasVindasClient } from "../m/[tableCode]/boas-vindas/BoasVindasClient";

// Boas-vindas sem mesa — link pra divulgar fora do QR code (ex.: bio do
// Instagram), com o botão de pedir takeaway em vez do de ver o cardápio de
// mesa (que não faz sentido sem uma mesa/sessão). Mesmo conteúdo/visual
// configurado em Cardápio > Boas-vindas, só que essa variante nunca mostra
// o botão de cardápio de mesa e só mostra o de takeaway se ativado.
export const dynamic = "force-dynamic";

export default async function BoasVindasSemMesaPage({ params }: { params: { slug: string } }) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { slug: params.slug },
    include: { client: { select: { isActive: true } }, activeMenuTheme: true },
  });
  if (!restaurant) notFound();

  const orderHref = `/r/${params.slug}/levar`;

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

  // Desativada (ou sem o botão de takeaway configurado) — não tem razão
  // pra parar aqui, manda direto pro pedido.
  if (!restaurant.welcomePageEnabled || !restaurant.welcomeOrderEnabled) {
    redirect(orderHref);
  }

  const reviewHref = restaurant.googleReviewUrl || `/r/${params.slug}/avaliar`;

  const translationRows =
    restaurant.enabledLanguages.length > 0
      ? await prisma.translation.findMany({ where: { restaurantId: restaurant.id } })
      : [];
  const translations = buildTranslationMap(translationRows);

  return (
    <BoasVindasClient
      restaurantSlug={restaurant.slug}
      restaurantId={restaurant.id}
      restaurantName={restaurant.name}
      brandColor={restaurant.brandColor}
      logoUrl={restaurant.logoUrl}
      logoSize={restaurant.welcomeLogoSize}
      title={restaurant.welcomeTitle}
      textColor={restaurant.welcomeTextColor}
      backgroundType={restaurant.welcomeBackgroundType as "COLOR" | "IMAGE"}
      backgroundColor={restaurant.welcomeBackgroundColor}
      backgroundImageUrl={restaurant.welcomeBackgroundImageUrl}
      reviewButtonText={restaurant.welcomeReviewButtonText}
      instagramUrl={restaurant.welcomeInstagramUrl}
      instagramButtonText={restaurant.welcomeInstagramButtonText}
      wifiEnabled={restaurant.welcomeWifiEnabled}
      wifiButtonText={restaurant.welcomeWifiButtonText}
      wifiPassword={restaurant.welcomeWifiPassword}
      orderHref={orderHref}
      orderButtonText={restaurant.welcomeOrderButtonText}
      reviewHref={reviewHref}
      reviewOpensNewTab={!!restaurant.googleReviewUrl}
      decoration={restaurant.activeMenuTheme?.decoration ?? "none"}
      enabledLanguages={restaurant.enabledLanguages}
      translations={translations}
    />
  );
}
