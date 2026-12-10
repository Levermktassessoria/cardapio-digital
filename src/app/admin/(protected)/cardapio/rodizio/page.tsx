import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { RodizioSettingsClient } from "./RodizioSettingsClient";

export default async function RodizioPage() {
  const { restaurantId } = await getRestaurantFilter();
  if (!restaurantId) return <SearchClientPlaceholder what="o rodízio" />;
  await requireFeaturePage("cardapio");

  const [restaurant, tiers] = await Promise.all([
    prisma.restaurant.findUnique({ where: { id: restaurantId }, select: { rodizioEnabled: true } }),
    prisma.menu.findMany({
      where: { restaurantId, kind: "RODIZIO" },
      orderBy: { order: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Rodízio japonês</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Crie um nível (ex.: Executivo, Premium), depois marque um produto do Salão como a entrada
          dele — ao ser pedido e aprovado pelo balcão, libera pra mesa o cardápio de peças desse nível.
        </p>
      </div>
      <RodizioSettingsClient initialEnabled={!!restaurant?.rodizioEnabled} tiers={tiers} />
    </div>
  );
}
