import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { ImportarPdfClient } from "./ImportarPdfClient";

export default async function ImportarPdfPage() {
  const { restaurantId } = await getRestaurantFilter();
  if (!restaurantId) return <SearchClientPlaceholder what="o cardápio" />;
  await requireFeaturePage("cardapio");

  const [categories, environments] = await Promise.all([
    prisma.menuCategory.findMany({
      where: { restaurantId },
      orderBy: { order: "asc" },
      select: { id: true, name: true },
    }),
    prisma.environment.findMany({
      where: { restaurantId },
      orderBy: { order: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <ImportarPdfClient
      categories={categories}
      environments={environments}
      apiConfigured={!!process.env.ANTHROPIC_API_KEY}
    />
  );
}
