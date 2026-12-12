import Link from "next/link";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { listCustomers } from "@/lib/actions/customers";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";

export default async function ClientesPage() {
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="a base de clientes" />;
  await requireFeaturePage("encomendas");

  const customers = await listCustomers();

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-text">Base de clientes</h1>
        <p className="mt-1 text-sm text-text-muted">
          Clientes que já fizeram pedido de takeaway — só deste restaurante, nunca compartilhada com outras unidades
          suas.
        </p>
      </div>

      {customers.length === 0 ? (
        <p className="rounded-xl border border-border bg-surface px-4 py-6 text-center text-sm text-text-muted">
          Nenhum cliente cadastrado ainda.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-bg text-left text-text-muted">
                <th className="px-4 py-2 font-medium">Nome</th>
                <th className="px-4 py-2 font-medium">Telefone</th>
                <th className="px-4 py-2 font-medium">Email</th>
                <th className="px-4 py-2 font-medium">Pedidos</th>
                <th className="px-4 py-2 font-medium">Último pedido</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id} className="border-b border-border last:border-0 hover:bg-bg">
                  <td className="px-4 py-2">
                    <Link href={`/admin/encomendas/clientes/${c.id}`} className="font-medium text-text hover:underline">
                      {c.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2 text-text">{c.phone}</td>
                  <td className="px-4 py-2 text-text">{c.email}</td>
                  <td className="px-4 py-2 text-text">{c.orderCount}</td>
                  <td className="px-4 py-2 text-text-muted">
                    {c.lastOrderAt
                      ? c.lastOrderAt.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" })
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
