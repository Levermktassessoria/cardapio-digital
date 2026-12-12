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
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export default async function ConfiguracoesPage() {
  const { session, restaurantId } = await getRestaurantFilter();
  const isSuperAdmin = session.user.role === "SUPER_ADMIN";
  if (restaurantId) await requireFeaturePage("configuracoes");

  return (
    <div className="space-y-8">
      {restaurantId && <RestaurantSettings restaurantId={restaurantId} />}

      {isSuperAdmin && (
        <section className="max-w-4xl space-y-4">
          <h2 className="text-lg font-semibold text-text">Gerir clientes</h2>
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
        className="block rounded-xl border border-border bg-surface p-4 text-sm font-medium text-text hover:bg-bg"
      >
        🌐 Idiomas do cardápio — adquirir inglês, espanhol, francês →
      </Link>
      <Link
        href="/admin/configuracoes/motivos-cancelamento"
        className="block rounded-xl border border-border bg-surface p-4 text-sm font-medium text-text hover:bg-bg"
      >
        ❌ Formulário de cancelamento — pergunta e motivos de múltipla escolha →
      </Link>
      <Card className="text-sm text-text-muted">
        <p>
          Cardápio público em:{" "}
          <code className="rounded bg-bg px-1">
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
        <div className="mt-2 border-t border-border pt-2">
          <CopyLinkRow label="Cardápio de takeaway (pra divulgar)" url={`${siteUrl}/r/${restaurant.slug}/levar`} />
        </div>
      </Card>
      <SettingsForm restaurant={restaurant} />
    </div>
  );
}

async function ClientsList() {
  const clients = await listClients();

  return (
    <div className="space-y-4">
      {clients.map((client) => (
        <div key={client.id} className="rounded-xl border border-border bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-text">{client.name}</span>
              <Badge status={client.isActive ? "success" : "danger"}>{client.isActive ? "Ativo" : "Pausado"}</Badge>
            </div>
            <ToggleActiveButton kind="client" id={client.id} name={client.name} isActive={client.isActive} />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-text-muted">
                  <th className="px-4 py-2 font-medium">Restaurante</th>
                  <th className="px-4 py-2 font-medium">Login do dono</th>
                  <th className="px-4 py-2 font-medium">Pedidos</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {client.restaurants.map((r) => (
                  <tr key={r.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-2 font-medium text-text">{r.name}</td>
                    <td className="px-4 py-2 text-text">{r.ownerEmail ?? "—"}</td>
                    <td className="px-4 py-2 text-text">{r.orderCount}</td>
                    <td className="px-4 py-2">
                      <Badge status={r.isActive ? "success" : "danger"}>{r.isActive ? "Ativo" : "Pausado"}</Badge>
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
        <p className="rounded-xl border border-border bg-surface px-4 py-6 text-center text-text-muted">
          Nenhum cliente cadastrado ainda.
        </p>
      )}
    </div>
  );
}
