import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { parseDateRangeParams } from "@/lib/order-analytics";
import { DateRangeFilter } from "@/components/DateRangeFilter";

export default async function AvaliacoesPage({
  searchParams,
}: {
  searchParams: { from?: string; to?: string };
}) {
  const { restaurantId } = await getRestaurantFilter();
  if (restaurantId) await requireFeaturePage("avaliacoes");
  const { fromDate, toDate } = parseDateRangeParams(searchParams.from, searchParams.to);

  const reviews = await prisma.review.findMany({
    where: {
      ...(restaurantId ? { restaurantId } : {}),
      createdAt: { gte: fromDate, lte: toDate },
    },
    include: { restaurant: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });

  const average =
    reviews.length > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : null;

  return (
    <div className="max-w-xl space-y-4">
      {!restaurantId && (
        <p className="rounded-xl border border-dashed bg-white px-4 py-2 text-sm text-neutral-500">
          Visão agregada de todos os clientes — busque um cliente no topo pra ver só o dele.
        </p>
      )}
      <DateRangeFilter />
      {average !== null && (
        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-neutral-500">Média das avaliações internas</p>
          <p className="text-2xl font-semibold">{average.toFixed(1)} ★ ({reviews.length})</p>
        </div>
      )}
      <div className="space-y-2">
        {reviews.map((review) => (
          <div key={review.id} className="rounded-xl border bg-white p-4">
            <div className="flex items-center justify-between">
              <span>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span>
              <span className="text-xs text-neutral-400">
                {new Date(review.createdAt).toLocaleDateString("pt-PT")}
              </span>
            </div>
            {!restaurantId && (
              <p className="text-xs text-neutral-400">{review.restaurant.name}</p>
            )}
            {review.customerName && <p className="mt-1 text-sm font-medium">{review.customerName}</p>}
            {review.comment && <p className="text-sm text-neutral-600">{review.comment}</p>}
          </div>
        ))}
        {reviews.length === 0 && <p className="text-sm text-neutral-500">Ainda sem avaliações.</p>}
      </div>
    </div>
  );
}
