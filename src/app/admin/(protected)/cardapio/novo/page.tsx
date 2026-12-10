import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { NovoCardapioForm } from "./NovoCardapioForm";

export default async function NovoCardapioPage() {
  const { restaurantId } = await getRestaurantFilter();
  if (!restaurantId) return <SearchClientPlaceholder what="criar um cardápio" />;
  await requireFeaturePage("cardapio");

  return (
    <div className="max-w-md space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Novo cardápio</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Cria um agrupamento novo de produtos — por enquanto é só organização dentro do admin, ainda
          sem tela pública própria. Pra Rodízio Japonês, use &quot;Rodízio japonês&quot; no menu Cardápio.
        </p>
      </div>
      <NovoCardapioForm />
    </div>
  );
}
