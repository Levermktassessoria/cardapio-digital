import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getTableByCode, isRestaurantUsable, buildTranslationMap } from "@/lib/restaurant-data";
import { BoasVindasClient } from "./BoasVindasClient";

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
    include: { client: { select: { isActive: true } }, activeMenuTheme: true },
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

  // Vai direto pra avaliação do Google quando configurado; só cai na página
  // interna de avaliação como alternativa, se o dono ainda não colocou o link.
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
      menuButtonText={restaurant.welcomeMenuButtonText}
      reviewButtonText={restaurant.welcomeReviewButtonText}
      instagramUrl={restaurant.welcomeInstagramUrl}
      instagramButtonText={restaurant.welcomeInstagramButtonText}
      wifiEnabled={restaurant.welcomeWifiEnabled}
      wifiButtonText={restaurant.welcomeWifiButtonText}
      wifiPassword={restaurant.welcomeWifiPassword}
      menuHref={menuHref}
      reviewHref={reviewHref}
      reviewOpensNewTab={!!restaurant.googleReviewUrl}
      decoration={restaurant.activeMenuTheme?.decoration ?? "none"}
      enabledLanguages={restaurant.enabledLanguages}
      translations={translations}
    />
  );
}
