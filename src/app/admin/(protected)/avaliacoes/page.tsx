import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { parseDateRangeParams } from "@/lib/order-analytics";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { Card } from "@/components/ui/Card";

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
        <p className="rounded-xl border border-dashed border-border bg-surface px-4 py-2 text-sm text-text-muted">
          Visão agregada de todos os clientes — busque um cliente no topo pra ver só o dele.
        </p>
      )}
      <DateRangeFilter />
      {average !== null && (
        <Card>
          <p className="text-sm text-text-muted">Média das avaliações internas</p>
          <p className="text-2xl font-semibold text-text">{average.toFixed(1)} ★ ({reviews.length})</p>
        </Card>
      )}
      <div className="space-y-2">
        {reviews.map((review) => (
          <Card key={review.id}>
            <div className="flex items-center justify-between">
              <span className="text-accent-end">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span>
              <span className="text-xs text-text-muted">
                {new Date(review.createdAt).toLocaleDateString("pt-PT")}
              </span>
            </div>
            {!restaurantId && (
              <p className="text-xs text-text-muted">{review.restaurant.name}</p>
            )}
            {review.customerName && <p className="mt-1 text-sm font-medium text-text">{review.customerName}</p>}
            {review.comment && <p className="text-sm text-text-muted">{review.comment}</p>}
          </Card>
        ))}
        {reviews.length === 0 && <p className="text-sm text-text-muted">Ainda sem avaliações.</p>}
      </div>
    </div>
  );
}
