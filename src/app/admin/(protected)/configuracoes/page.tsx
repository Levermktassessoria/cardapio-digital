import { prisma } from "@/lib/prisma";
import { requireRestaurantSession } from "@/lib/session";
import { SettingsForm } from "./SettingsForm";

export default async function ConfiguracoesPage() {
  const session = await requireRestaurantSession();
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: session.user.restaurantId },
  });
  if (!restaurant) return null;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  return (
    <div className="max-w-xl space-y-4">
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
      </div>
      <SettingsForm restaurant={restaurant} />
    </div>
  );
}
