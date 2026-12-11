import { prisma } from "@/lib/prisma";
import { getRestaurantFilter, requireFeaturePage } from "@/lib/session";
import { SearchClientPlaceholder } from "@/components/SearchClientPlaceholder";
import { countAiUsageThisMonth } from "@/lib/ai-usage";
import { ImportarPdfClient } from "./ImportarPdfClient";

export default async function ImportarPdfPage() {
  const { restaurantId } = await getRestaurantFilter();
  if (!restaurantId) return <SearchClientPlaceholder what="o cardápio" />;
  await requireFeaturePage("cardapio");

  const [categories, environments, restaurant, used] = await Promise.all([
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
    prisma.restaurant.findUnique({ where: { id: restaurantId }, select: { pdfImportLimitPerMonth: true } }),
    countAiUsageThisMonth(restaurantId, "PDF_IMPORT"),
  ]);

  return (
    <ImportarPdfClient
      categories={categories}
      environments={environments}
      apiConfigured={!!process.env.ANTHROPIC_API_KEY}
      usage={{ used, limit: restaurant?.pdfImportLimitPerMonth ?? 0 }}
    />
  );
}
