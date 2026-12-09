import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";

// Aprovação de pedidos de takeaway (aceitar/recusar) e o histórico dos já
// aprovados — a lógica de verdade entra numa etapa seguinte, junto com a
// integração na cozinha; por enquanto só evita a aba ficar sem página.
export default async function EncomendasPage() {
  const { restaurantId } = await getRestaurantFilter();
  if (!restaurantId) return <SearchClientPlaceholder what="as encomendas" />;
  await requireFeaturePage("encomendas");

  const orders = await prisma.order.findMany({
    where: { restaurantId, orderType: "TAKEAWAY" },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Encomendas</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Pedidos pra levar — aguardando aprovação e já em andamento.
        </p>
      </div>

      {orders.length === 0 ? (
        <p className="rounded-xl border bg-white px-4 py-6 text-center text-sm text-neutral-400">
          Nenhum pedido de takeaway ainda.
        </p>
      ) : (
        <p className="rounded-xl border bg-white px-4 py-6 text-center text-sm text-neutral-400">
          {orders.length} pedido(s) — tela de aprovação ainda em construção.
        </p>
      )}
    </div>
  );
}
