import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { listClients } from "@/lib/actions/super-admin";
import { SettingsForm } from "./SettingsForm";
import { ClientesForm } from "./ClientesForm";
import { ToggleActiveButton } from "./ToggleActiveButton";
import { AddRestaurantForm } from "./AddRestaurantForm";
import { ResetOwnerPasswordButton } from "./ResetOwnerPasswordButton";
import { RestaurantLimitsForm } from "./RestaurantLimitsForm";
import { CopyLinkRow } from "@/components/CopyLinkRow";

export default async function ConfiguracoesPage() {
  const { session, restaurantId } = await getRestaurantFilter();
  const isSuperAdmin = session.user.role === "SUPER_ADMIN";
  if (restaurantId) await requireFeaturePage("configuracoes");

  return (
    <div className="space-y-8">
      {restaurantId && <RestaurantSettings restaurantId={restaurantId} />}

      {isSuperAdmin && (
        <section className="max-w-4xl space-y-4">
          <h2 className="text-lg font-semibold text-neutral-900">Gerir clientes</h2>
          <ClientesForm />
          <ClientsList />
        </section>
      )}
    </div>
  );
}

async function RestaurantSettings({ restaurantId }: { restaurantId: string }) {
  const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } });
  if (!restaurant) return null;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  return (
    <div className="max-w-xl space-y-4">
      <Link
        href="/admin/configuracoes/idiomas"
        className="block rounded-xl border bg-white p-4 text-sm font-medium text-neutral-900 hover:bg-neutral-50"
      >
        🌐 Idiomas do cardápio — adquirir inglês, espanhol, francês →
      </Link>
      <Link
        href="/admin/configuracoes/motivos-cancelamento"
        className="block rounded-xl border bg-white p-4 text-sm font-medium text-neutral-900 hover:bg-neutral-50"
      >
        ❌ Formulário de cancelamento — pergunta e motivos de múltipla escolha →
      </Link>
      <div className="rounded-xl border bg-white p-4 text-sm text-neutral-600">
        <p>
          Cardápio público em:{" "}
          <code className="rounded bg-neutral-100 px-1">
            {siteUrl}/r/{restaurant.slug}/m/[codigo-da-mesa]
          </code>
        </p>
        <p className="mt-1">
          Tela da cozinha:{" "}
          <a className="text-blue-600" href={`/r/${restaurant.slug}/cozinha`} target="_blank" rel="noreferrer">
            {siteUrl}/r/{restaurant.slug}/cozinha
          </a>
        </p>
        <p>
          Tela do balcão:{" "}
          <a className="text-blue-600" href={`/r/${restaurant.slug}/balcao`} target="_blank" rel="noreferrer">
            {siteUrl}/r/{restaurant.slug}/balcao
          </a>
        </p>
        <div className="mt-2 border-t pt-2">
          <CopyLinkRow label="Cardápio de takeaway (pra divulgar)" url={`${siteUrl}/r/${restaurant.slug}/levar`} />
        </div>
      </div>
      <SettingsForm restaurant={restaurant} />
    </div>
  );
}

async function ClientsList() {
  const clients = await listClients();

  return (
    <div className="space-y-4">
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
                      <div className="flex gap-1.5">
                        <ResetOwnerPasswordButton
                          restaurantId={r.id}
                          restaurantName={r.name}
                          ownerEmail={r.ownerEmail}
                        />
                        <RestaurantLimitsForm
                          restaurantId={r.id}
                          restaurantName={r.name}
                          pdfImportLimitPerMonth={r.pdfImportLimitPerMonth}
                          translationGenerateLimitPerMonth={r.translationGenerateLimitPerMonth}
                        />
                        <ToggleActiveButton kind="restaurant" id={r.id} name={r.name} isActive={r.isActive} />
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
    </div>
  );
}
