import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { BolosSettingsClient } from "./BolosSettingsClient";

export default async function BolosPage() {
  const { restaurantId } = await getRestaurantFilter();
  if (!restaurantId) return <SearchClientPlaceholder what="os bolos personalizados" />;
  await requireFeaturePage("cardapio");

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: { cakeBuilderEnabled: true },
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Bolos personalizados</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Depois de ativar, vá em Cardápio → Takeaway: marque uma categoria como &quot;Bolos personalizados&quot;
          (com a antecedência mínima de retirada) e, dentro dela, marque o(s) produto(s) que abrem o
          construtor visual — crie 5 grupos de modificador (Massa, Recheio, Andares, Tamanho, Sabor) e
          ligue cada um à dimensão certa.
        </p>
      </div>
      <BolosSettingsClient initialEnabled={!!restaurant?.cakeBuilderEnabled} />
    </div>
  );
}
