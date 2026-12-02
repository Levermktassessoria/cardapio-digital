import Link from "next/link";
import { requireSuperAdmin } from "@/lib/session";
import { listClients } from "@/lib/actions/super-admin";
import { SignOutButton } from "../(protected)/SignOutButton";
import { ClientesForm } from "./ClientesForm";
import { ToggleActiveButton } from "./ToggleActiveButton";
import { EnterRestaurantButton } from "./EnterRestaurantButton";
import { AddRestaurantForm } from "./AddRestaurantForm";

export default async function ClientesPage() {
  const session = await requireSuperAdmin();
  const clients = await listClients();

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="flex items-center justify-between border-b bg-white px-4 py-3">
        <div>
          <p className="font-semibold">Super admin</p>
          <p className="text-xs text-neutral-500">{session.user.email}</p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <Link href="/admin/historico" className="text-neutral-600 hover:text-neutral-900">
            Histórico
          </Link>
          <Link href="/admin/conta" className="text-neutral-600 hover:text-neutral-900">
            Minha conta
          </Link>
          <SignOutButton />
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-6 p-4">
        <section>
          <h1 className="mb-3 text-lg font-semibold text-neutral-900">Cadastrar cliente novo</h1>
          <ClientesForm />
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-neutral-900">Clientes ({clients.length})</h2>

          {clients.map((client) => (
            <div key={client.id} className="rounded-xl border bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-neutral-50 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-neutral-900">{client.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      client.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                    }`}
                  >
                    {client.isActive ? "Ativo" : "Pausado"}
                  </span>
                </div>
                <ToggleActiveButton kind="client" id={client.id} name={client.name} isActive={client.isActive} />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-neutral-500">
                      <th className="px-4 py-2 font-medium">Restaurante</th>
                      <th className="px-4 py-2 font-medium">Login do dono</th>
                      <th className="px-4 py-2 font-medium">Pedidos</th>
                      <th className="px-4 py-2 font-medium">Status</th>
                      <th className="px-4 py-2 font-medium"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {client.restaurants.map((r) => (
                      <tr key={r.id} className="border-b last:border-0">
                        <td className="px-4 py-2 font-medium text-neutral-900">{r.name}</td>
                        <td className="px-4 py-2 text-neutral-700">{r.ownerEmail ?? "—"}</td>
                        <td className="px-4 py-2 text-neutral-700">{r.orderCount}</td>
                        <td className="px-4 py-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                              r.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                            }`}
                          >
                            {r.isActive ? "Ativo" : "Pausado"}
                          </span>
                        </td>
                        <td className="px-4 py-2">
                          <div className="flex items-center gap-2">
                            <EnterRestaurantButton restaurantId={r.id} />
                            <ToggleActiveButton
                              kind="restaurant"
                              id={r.id}
                              name={r.name}
                              isActive={r.isActive}
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="px-4 py-3">
                <AddRestaurantForm clientId={client.id} />
              </div>
            </div>
          ))}

          {clients.length === 0 && (
            <p className="rounded-xl border bg-white px-4 py-6 text-center text-neutral-400">
              Nenhum cliente cadastrado ainda.
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
