import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { listEnvironments } from "@/lib/actions/environments";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { AmbientesForm } from "./AmbientesForm";
import { DeleteEnvironmentButton } from "./DeleteEnvironmentButton";

export default async function AmbientesPage() {
  const ctx = await getRestaurantFilter();
  if (!ctx.restaurantId) return <SearchClientPlaceholder what="os ambientes" />;
  await requireFeaturePage("ambientes");
  const { restaurantSlug } = ctx;

  const environments = await listEnvironments();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  return (
    <div className="max-w-2xl space-y-4">
      <p className="text-sm text-text-muted">
        Cada ambiente ganha sua própria tela de pedidos (cozinha, balcão, bar...) e aparece no menu
        lateral. Ao criar um prato no cardápio, você escolhe pra qual ambiente ele vai.
      </p>
      <AmbientesForm />
      <div className="divide-y divide-border rounded-lg border border-border bg-surface">
        {environments.map((env) => (
          <div key={env.id} className="flex items-center justify-between gap-2 p-4">
            <div>
              <p className="font-medium text-text">{env.name}</p>
              <a
                href={`/r/${restaurantSlug}/${env.slug}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-blue-600"
              >
                {siteUrl}/r/{restaurantSlug}/{env.slug}
              </a>
              <p className="text-xs text-text-muted">{env._count.items} prato(s) usando este ambiente</p>
            </div>
            <DeleteEnvironmentButton environmentId={env.id} />
          </div>
        ))}
      </div>
    </div>
  );
}
