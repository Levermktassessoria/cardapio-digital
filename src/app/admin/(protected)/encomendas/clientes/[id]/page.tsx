import Link from "next/link";
import { notFound } from "next/navigation";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { getCustomerWithOrders } from "@/lib/actions/customers";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { formatCents } from "@/lib/money";

export default async function ClienteDetailPage({ params }: { params: { id: string } }) {
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="o cliente" />;
  await requireFeaturePage("encomendas");

  const customer = await getCustomerWithOrders(params.id);
  if (!customer) notFound();

  return (
    <div className="max-w-2xl space-y-4">
      <Link href="/admin/encomendas/clientes" className="text-sm text-neutral-500 hover:underline">
        ← Base de clientes
      </Link>

      <div className="rounded-xl border bg-white p-4">
        <h1 className="text-lg font-semibold text-neutral-900">{customer.name}</h1>
        <p className="text-sm text-neutral-600">{customer.phone}</p>
        <p className="text-sm text-neutral-600">{customer.email}</p>
      </div>

      <div>
        <h2 className="mb-2 text-sm font-medium text-neutral-700">Histórico de pedidos</h2>
        {customer.orders.length === 0 ? (
          <p className="rounded-xl border bg-white px-4 py-6 text-center text-sm text-neutral-400">
            Sem pedidos ainda.
          </p>
        ) : (
          <div className="space-y-2">
            {customer.orders.map((order) => (
              <div key={order.id} className="rounded-xl border bg-white p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-neutral-500">
                    {order.createdAt.toLocaleString("pt-PT", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span className="text-sm font-medium text-neutral-900">{formatCents(order.totalCents)}</span>
                </div>
                <ul className="mt-1 text-sm text-neutral-700">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      {item.quantity}x {item.nameSnapshot}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
