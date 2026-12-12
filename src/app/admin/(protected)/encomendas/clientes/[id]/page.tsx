import Link from "next/link";
import { notFound } from "next/navigation";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { getCustomerWithOrders } from "@/lib/actions/customers";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { Card } from "@/components/ui/Card";
import { formatCents } from "@/lib/money";

export default async function ClienteDetailPage({ params }: { params: { id: string } }) {
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="o cliente" />;
  await requireFeaturePage("encomendas");

  const customer = await getCustomerWithOrders(params.id);
  if (!customer) notFound();

  return (
    <div className="max-w-2xl space-y-4">
      <Link href="/admin/encomendas/clientes" className="text-sm text-text-muted hover:underline">
        ← Base de clientes
      </Link>

      <Card>
        <h1 className="text-lg font-semibold text-text">{customer.name}</h1>
        <p className="text-sm text-text-muted">{customer.phone}</p>
        <p className="text-sm text-text-muted">{customer.email}</p>
      </Card>

      <div>
        <h2 className="mb-2 text-sm font-medium text-text">Histórico de pedidos</h2>
        {customer.orders.length === 0 ? (
          <p className="rounded-xl border border-border bg-surface px-4 py-6 text-center text-sm text-text-muted">
            Sem pedidos ainda.
          </p>
        ) : (
          <div className="space-y-2">
            {customer.orders.map((order) => (
              <Card key={order.id} padding="sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-text-muted">
                    {order.createdAt.toLocaleString("pt-PT", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span className="text-sm font-medium text-text">{formatCents(order.totalCents)}</span>
                </div>
                <ul className="mt-1 text-sm text-text">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      {item.quantity}x {item.nameSnapshot}
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
